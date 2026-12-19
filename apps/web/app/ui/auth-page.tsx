import Link from "next/link";
import { ArrowLeft, Clipboard } from "lucide-react";
import { AuthForm } from "./auth-form";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const signingIn = mode === "login";
  return (
    <main className="auth">
      <Link className="back-link" href="/"><ArrowLeft size={17} /> Back to home</Link>
      <section className="panel auth-panel">
        <Link className="brand" href="/"><span className="logo"><Clipboard size={19} /></span>CloudBoard</Link>
        <h1>{signingIn ? "Welcome back" : "Create your account"}</h1>
        <p className="muted">{signingIn ? "Sign in to open your clipboard history." : "Connect your devices and start sharing clipboard items."}</p>
        <AuthForm mode={mode} />
        <p className="auth-footer">{signingIn ? "New to CloudBoard?" : "Already have an account?"} <Link href={signingIn ? "/register" : "/login"}>{signingIn ? "Create an account" : "Sign in"}</Link></p>
      </section>
    </main>
  );
}
