import Link from "next/link"; import { AuthForm } from "../ui/auth-form";
export default function Register(){return <main className="shell auth"><div className="brand"><span className="logo">CB</span>CloudBoard</div><div className="panel"><h1>Create account</h1><AuthForm mode="register"/><p className="meta">Already registered? <Link href="/login">Sign in</Link></p></div></main>}
