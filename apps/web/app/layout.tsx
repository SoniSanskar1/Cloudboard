import type { Metadata, Viewport } from "next"; import "./globals.css";
export const metadata: Metadata = { title: "CloudBoard", description: "Your private cross-device clipboard", manifest: "/manifest.webmanifest", icons: { icon: "/icon.svg" } };
export const viewport: Viewport = { themeColor: "#0d9488" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}<script dangerouslySetInnerHTML={{__html:`if('serviceWorker' in navigator){addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))}`}} /></body></html>; }
