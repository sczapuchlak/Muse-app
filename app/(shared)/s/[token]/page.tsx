import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SharedSpace } from "@/components/lists/SharedSpace";
import { openShare } from "@/lib/lists/share-server";
import { isThemeId } from "@/lib/themes";

async function Shared({ params }: { params: Promise<{ token: string }> }) {
  await connection(); // Filtered fresh on every request, so changes and "turn off" apply at once.
  const open = await openShare((await params).token); if (!open) notFound();
  const theme = isThemeId(open.theme) ? open.theme : null;
  return <>
    {/* The theme chosen for the link, before first paint; the visitor's own saved theme isn't changed. */}
    {theme && <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute("data-theme",${JSON.stringify(theme)})` }} />}
    <SharedSpace shared={open.shared} theme={theme} today={open.today} />
  </>;
}
export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={<main className="muse-page" role="status" aria-busy="true">Opening…</main>}><Shared params={params} /></Suspense>;
}
