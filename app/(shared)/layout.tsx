import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MuseAtmosphere } from "@/components/MuseAtmosphere";
import "@/components/AppShell.css";

// Pages anyone with the link can open. No session, no account, nothing from the private app around them.
export const metadata: Metadata = { title: "Shared from Muse", description: "A page shared from Muse.", robots: { index: false, follow: false, noarchive: true }, referrer: "no-referrer" };
export default function Layout({ children }: { children: ReactNode }) {
  return <div className="muse-app-shell muse-shared-shell" data-module="spaces" data-rail="collapsed"><MuseAtmosphere /><div className="muse-app-main"><div className="muse-app-content">{children}</div></div></div>;
}
