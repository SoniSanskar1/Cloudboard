import Link from "next/link";
import { ArrowRight, Clipboard, Clock3, FileText, Image, Layers, Link2, Monitor, ShieldCheck, Smartphone } from "lucide-react";

const examples = [
  { Icon: FileText, kind: "text", title: "Notes from the design review", detail: "MacBook · Text" },
  { Icon: Link2, kind: "url", title: "github.com/SoniSanskar1/Cloudboard", detail: "iPhone · Link" },
  { Icon: Image, kind: "image", title: "Screenshot.png", detail: "Android · Image" },
];

export default function Home() {
  return (
    <main className="marketing">
      <header className="marketing-nav">
        <Link className="brand" href="/"><span className="logo"><Clipboard size={19} /></span>CloudBoard</Link>
        <div className="actions">
          <Link className="button ghost" href="/login">Sign in</Link>
          <Link className="button" href="/register">Create account <ArrowRight size={16} /></Link>
        </div>
      </header>

      <section className="landing-hero">
        <div>
          <h1>Copy here.<br /><span>Paste anywhere.</span></h1>
          <p>Send text, links, and screenshots between your devices. Open one clipboard history wherever you’re working.</p>
          <div className="actions">
            <Link className="button" href="/dashboard">Open dashboard <ArrowRight size={18} /></Link>
            <a className="button ghost" href="#devices">See supported devices</a>
          </div>
        </div>
        <div className="landing-demo">
          <div className="demo-window">
            <div className="demo-heading"><div className="brand"><span className="logo"><Clipboard size={17} /></span>Clipboard history</div><span>Example</span></div>
            {examples.map(({ Icon, kind, title, detail }) => (
              <div className="demo-item" key={kind}>
                <span className={`kind-icon ${kind}`}><Icon size={19} /></span>
                <div><strong>{title}</strong><small>{detail}</small></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-features" id="devices" aria-label="CloudBoard features">
        <article><Layers /><h2>Available across devices</h2><p>Use CloudBoard on Windows, macOS, Android, iPhone Shortcuts, and the web.</p></article>
        <article><ShieldCheck /><h2>Encrypted storage</h2><p>Clipboard items are encrypted before storage and available through your account.</p></article>
        <article><Clock3 /><h2>Automatic expiry</h2><p>Text and links expire after 24 hours. Images expire after 2 hours.</p></article>
      </section>
      <footer className="landing-footer">
        <a href="https://github.com/SoniSanskar1/Cloudboard/releases"><Monitor size={17} /> Windows and Android downloads</a>
        <a href="https://github.com/SoniSanskar1/Cloudboard/blob/main/docs/MACOS_SETUP.md">macOS setup</a>
        <a href="https://github.com/SoniSanskar1/Cloudboard/blob/main/docs/IPHONE_SETUP.md"><Smartphone size={17} /> iPhone Shortcuts setup</a>
      </footer>
    </main>
  );
}
