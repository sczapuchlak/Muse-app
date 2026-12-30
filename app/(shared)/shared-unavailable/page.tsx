import { MuseStar } from "@/components/MuseStar";
export const metadata = { title: "Not available · Muse" };
/** Shown (with a 404) for a link that was turned off, never existed, or whose page was taken out of sharing. It never says which. */
export default function Page() {
  return <main className="muse-page muse-shared-gone"><MuseStar size={34} /><h1>This page isn’t available</h1><p>The link may have been turned off, or it may be missing a few characters. Ask the person who sent it for a new one.</p></main>;
}
