import { useEffect, useState } from "react";

export function App() {
  const [config, setConfig] = useState<{ apiUrl: string; paired: boolean } | null>(null);
  const [status, setStatus] = useState("Connecting...");
  const [error, setError] = useState("");

  useEffect(() => {
    window.cloudboard.getConfig().then((value) => {
      setConfig(value);
      setStatus(value.paired ? "Connected" : "Not paired");
    });
    window.cloudboard.onState((value) => {
      setStatus(value.connected ? "Connected" : "Offline");
      setError(value.error ?? "");
    });
    window.cloudboard.onRemote((value) => setStatus(`Synced ${value.contentType.toLowerCase()} from CloudBoard`));
  }, []);

  if (!config) return <main className="center">Loading CloudBoard...</main>;
  if (!config.paired) return <main className="center"><form className="card" onSubmit={async (event) => {
    event.preventDefault(); setError(""); const form = new FormData(event.currentTarget);
    try {
      await window.cloudboard.pair({ apiUrl: String(form.get("apiUrl")), code: String(form.get("code")).replace(/\s/g, ""), name: String(form.get("name")) });
      setConfig({ ...config, paired: true }); setStatus("Connected");
    } catch (caught) { setError(String(caught)); }
  }}><div className="brand"><span>CB</span>CloudBoard</div><h1>Pair this Windows PC</h1><p>Generate a six-digit code in the CloudBoard web dashboard.</p><label>CloudBoard URL<input name="apiUrl" defaultValue={config.apiUrl} type="url" required /></label><label>Device name<input name="name" defaultValue="Windows PC" required /></label><label>Pairing code<input name="code" inputMode="numeric" pattern="[0-9 ]{6,7}" required /></label>{error && <p className="error">{error}</p>}<button>Pair device</button></form></main>;

  return <main><header><div className="brand"><span>CB</span>CloudBoard</div><div className="status">Connected: {status}</div></header><section className="hero"><h1>Clipboard sync is active</h1><p>Copy text, a URL, or a screenshot. CloudBoard sends it without interrupting your workflow.</p><div className="actions"><button onClick={() => window.cloudboard.sendNow()}>Send current clipboard</button><button className="secondary" onClick={async () => { await window.cloudboard.logout(); setConfig({ ...config, paired: false }); }}>Unpair this PC</button></div>{error && <p className="error">{error}</p>}</section><section className="card"><h2>How it works</h2><div className="row"><b>Local detection</b><span>Every second, no cloud request</span></div><div className="row"><b>Remote sync</b><span>Adaptive 2–30 second polling</span></div><div className="row"><b>Credential</b><span>Protected by system credential storage</span></div></section></main>;
}
