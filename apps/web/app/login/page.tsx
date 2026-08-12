import Link from "next/link"; import { AuthForm } from "../ui/auth-form";
export default function Login(){return <main className="shell auth"><div className="brand"><span className="logo">CB</span>CloudBoard</div><div className="panel"><h1>Welcome back</h1><AuthForm mode="login"/><p className="meta">No account? <Link href="/register">Create one</Link></p></div></main>}
