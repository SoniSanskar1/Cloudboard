"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Clipboard, Copy, Download, FileText, Image, Laptop, Link2, LogOut, Plus, RefreshCw, Search, Send, Smartphone, Upload } from "lucide-react";
import { MAX_IMAGE_BYTES, MAX_TEXT_BYTES, type ClipboardContentType } from "@cloudboard/shared";

type Item = {
  id: string; contentType: ClipboardContentType; mimeType: string; preview: string;
  sourceDevice: string; sizeBytes: number; createdAt: string; expiresAt: string;
};
type Device = { id: string; name: string; platform: string; revokedAt: string | null };
type Code = { pairingCode: string; expiresAt: string };

const types = {
  TEXT: { label: "Text", icon: FileText },
  URL: { label: "Link", icon: Link2 },
  IMAGE: { label: "Image", icon: Image },
};
const filters = { ALL: "All items", TEXT: "Text", URL: "Links", IMAGE: "Images" } as const;
const platforms: Record<string, string> = {
  WINDOWS: "Windows", MACOS: "macOS", IOS_SHORTCUT: "iPhone Shortcuts",
  ANDROID_PWA: "Android browser", ANDROID_NATIVE: "Android",
};
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" });

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.error?.message ?? "CloudBoard could not complete the request");
  return result.data;
}

async function content(id: string) {
  const response = await fetch(`/api/v1/clipboard/${id}/content`);
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error?.message ?? "Could not open this item");
  }
  return response.blob();
}

function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export function DashboardClient({ initialItems, devices }: { initialItems: Item[]; devices: Device[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<keyof typeof filters>("ALL");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [code, setCode] = useState<Code | null>(null);
  const [serverUrl, setServerUrl] = useState("");
  const [now, setNow] = useState(0);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, setPending] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const historyRequest = useRef(0);

  const refreshHistory = useCallback(async (signal?: AbortSignal) => {
    const requestId = ++historyRequest.current;
    const result = await request<Item[]>("/api/v1/clipboard", { signal });
    if (requestId === historyRequest.current && !signal?.aborted) setItems(result);
  }, []);

  useEffect(() => {
    let current: AbortController | undefined;
    function poll() {
      if (document.hidden || current) return;
      current = new AbortController();
      void refreshHistory(current.signal).catch(() => {
        // A manual refresh still reports errors to the user.
      }).finally(() => { current = undefined; });
    }
    const timer = window.setInterval(poll, 5000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      current?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [refreshHistory]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);

  const active = items.filter(item => Date.parse(item.expiresAt) > now);
  const search = query.trim().toLowerCase();
  const visible = active.filter(item =>
    (filter === "ALL" || item.contentType === filter) &&
    (!search || `${item.preview} ${item.sourceDevice}`.toLowerCase().includes(search)),
  );
  const seconds = code ? Math.max(0, Math.ceil((Date.parse(code.expiresAt) - now) / 1000)) : 0;

  async function run(id: string, task: () => Promise<string | void>) {
    setPending(id);
    setNotice(null);
    try {
      const message = await task();
      if (message) setNotice({ text: message });
    } catch (caught) {
      setNotice({ text: caught instanceof Error ? caught.message : "CloudBoard could not complete the action", error: true });
    } finally {
      setPending("");
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run("send", async () => {
      if (file) {
        if (!["image/png", "image/jpeg"].includes(file.type)) throw new Error("Choose a PNG or JPEG image");
        if (!file.size || file.size > MAX_IMAGE_BYTES) throw new Error("Choose an image up to 3 MiB");
        await request("/api/v1/clipboard/image", {
          method: "POST", headers: { "content-type": file.type }, body: file,
        });
      } else {
        const trimmed = draft.trim();
        if (!trimmed) throw new Error("Enter text or a link to send");
        if (new TextEncoder().encode(draft).length > MAX_TEXT_BYTES) throw new Error("Text and links must be 512 KiB or smaller");
        const url = /^https?:\/\/\S+$/i.test(trimmed) && URL.canParse(trimmed);
        await request("/api/v1/clipboard", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ contentType: url ? "URL" : "TEXT", content: url ? trimmed : draft }),
        });
      }
      setDraft("");
      setFile(null);
      try {
        await refreshHistory();
        setQuery("");
        setFilter("ALL");
        return "Sent to CloudBoard";
      } catch {
        return "Sent to CloudBoard. Refresh history to see the item.";
      }
    });
  }

  async function restore(item: Item) {
    await run(item.id, async () => {
      if (item.contentType === "IMAGE") {
        const url = URL.createObjectURL(await content(item.id));
        const link = document.createElement("a");
        link.href = url;
        link.download = `CloudBoard-${item.id}.${item.mimeType === "image/png" ? "png" : "jpg"}`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        return "Image download started";
      }
      if (!navigator.clipboard) throw new Error("Clipboard access is unavailable in this browser");
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        const text = content(item.id).then(async blob => new Blob([await blob.text()], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })]);
      } else {
        await navigator.clipboard.writeText(await (await content(item.id)).text());
      }
      return "Copied to your clipboard";
    });
  }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <Link className="brand" href="/"><span className="logo"><Clipboard size={19} /></span>CloudBoard</Link>
        <nav aria-label="Workspace">
          <a href="#history"><Clipboard size={18} /> History</a>
          <a href="#compose"><Send size={18} /> Send</a>
          <a href="#devices"><Laptop size={18} /> Devices</a>
        </nav>
        <div className="sidebar-bottom">
          <a href="https://github.com/SoniSanskar1/Cloudboard#readme" target="_blank" rel="noreferrer">Setup guides <ArrowUpRight size={15} /></a>
          <button disabled={Boolean(pending)} onClick={() => void run("logout", async () => {
            await request("/api/v1/auth/logout", { method: "POST" });
            router.replace("/login");
            router.refresh();
          })}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-heading">
          <div><h1>Clipboard</h1><p className="muted">Send and retrieve items from your connected devices.</p></div>
          <a className="button ghost" href="#pair-device"><Plus size={16} /> Pair a device</a>
        </header>
        {notice && <div className={`notice${notice.error ? " error" : ""}`} role={notice.error ? "alert" : "status"}>
          {notice.text}<button onClick={() => setNotice(null)} aria-label="Dismiss message">×</button>
        </div>}
        <div className="workspace-grid">
          <section className="panel history" id="history">
            <div className="panel-heading">
              <div><h2>History</h2><p className="muted">Most recent 30 items</p></div>
              <button className="button ghost" disabled={Boolean(pending)} onClick={() => void run("refresh", async () => {
                await refreshHistory();
                router.refresh();
              })}><RefreshCw size={15} /> {pending === "refresh" ? "Refreshing…" : "Refresh"}</button>
            </div>
            <div className="history-controls">
              <label className="search"><Search size={17} /><input aria-label="Search clipboard previews" placeholder="Search previews or devices" value={query} onChange={event => setQuery(event.target.value)} /></label>
              <div className="filter-group" aria-label="Filter clipboard history">
                {(Object.entries(filters) as [keyof typeof filters, string][]).map(([value, label]) => (
                  <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>
                ))}
              </div>
            </div>
            {visible.length === 0 && <div className="empty">
              <span className="kind-icon text"><Clipboard size={23} /></span>
              <strong>{active.length ? "No matching items" : "Your clipboard is empty"}</strong>
              <p className="muted">{active.length ? "Try a different search or filter." : "Send an item here or from a paired device."}</p>
            </div>}
            <ul className="items">
              {visible.map(item => {
                const { label, icon: Icon } = types[item.contentType];
                const image = item.contentType === "IMAGE";
                return <li className="item" key={item.id}>
                  <span className={`kind-icon ${item.contentType.toLowerCase()}`}><Icon size={19} /></span>
                  <div className="item-body">
                    <strong>{image ? `Image · ${size(item.sizeBytes)}` : item.preview}</strong>
                    <div className="meta">{label} · {item.sourceDevice} · <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))} UTC</time></div>
                    <div className="meta">Expires <time dateTime={item.expiresAt}>{dateFormat.format(new Date(item.expiresAt))} UTC</time></div>
                  </div>
                  <button className="button ghost compact" disabled={Boolean(pending)} onClick={() => void restore(item)}>
                    {image ? <Download size={15} /> : <Copy size={15} />}
                    {pending === item.id ? "Working…" : image ? "Download" : "Copy"}
                  </button>
                </li>;
              })}
            </ul>
          </section>

          <div className="column">
            <section className="panel" id="compose">
              <h2>Send an item</h2><p className="muted">Share text, a link, or an image.</p>
              <form onSubmit={send}>
                <textarea aria-label="Text or link to send" placeholder="Type or paste here…" rows={4} value={draft} disabled={pending === "send" || Boolean(file)} onChange={event => setDraft(event.target.value)} />
                <input type="file" hidden ref={fileInput} accept="image/png,image/jpeg" onChange={event => {
                  setFile(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }} />
                {file && <div className="attachment"><span>{file.name}</span><button type="button" disabled={Boolean(pending)} onClick={() => setFile(null)} aria-label="Remove image">×</button></div>}
                <div className="actions compose-actions">
                  <button type="button" className="button ghost" disabled={Boolean(pending)} onClick={() => fileInput.current?.click()}><Upload size={15} /> Image</button>
                  <button className="button" disabled={Boolean(pending) || (!file && !draft.trim())}><Send size={15} /> {pending === "send" ? "Sending…" : "Send"}</button>
                </div>
                <p className="meta">PNG or JPEG, up to 3 MiB.</p>
              </form>
            </section>
            <section className="panel" id="devices">
              <h2>Paired devices</h2>
              {devices.length === 0 && <p className="muted">No devices paired yet.</p>}
              <ul className="items devices">
                {devices.map(device => {
                  const Icon = device.platform.startsWith("ANDROID") || device.platform === "IOS_SHORTCUT" ? Smartphone : Laptop;
                  return <li className="item" key={device.id}><span className="kind-icon text"><Icon size={17} /></span><div className="item-body">
                    <strong>{device.name}</strong><div className="meta">{platforms[device.platform] ?? device.platform}{device.revokedAt ? " · Revoked" : ""}</div>
                  </div>{!device.revokedAt && <button className="button ghost compact" disabled={Boolean(pending)} onClick={() => {
                    if (!window.confirm(`Revoke ${device.name}?`)) return;
                    void run(device.id, async () => {
                      await request(`/api/v1/devices/${device.id}`, { method: "DELETE" });
                      router.refresh();
                      return `${device.name} revoked`;
                    });
                  }}>Revoke</button>}</li>;
                })}
              </ul>
              <div className="pairing" id="pair-device">
                <h3>Pair a device</h3><p className="muted">Enter your server URL and this one-time code in the app or shortcut.</p>
                {code && <div className="pairing-code">
                  {seconds ? <><strong>{code.pairingCode.slice(0, 3)} {code.pairingCode.slice(3)}</strong><small>Expires in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</small><small className="server-address">{serverUrl}</small></> : <small>Code expired. Generate a new one to continue.</small>}
                </div>}
                <button className="button ghost full" disabled={Boolean(pending)} onClick={() => void run("pair", async () => {
                  const result = await request<Code>("/api/v1/devices/pairing-code", { method: "POST" });
                  setNow(Date.now());
                  setServerUrl(window.location.origin);
                  setCode(result);
                })}><Plus size={16} /> {pending === "pair" ? "Generating…" : "Generate pairing code"}</button>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
