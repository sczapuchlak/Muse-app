import { SpacesPreview } from "@/components/spaces/preview/SpacesPreview";
// Spaces 2.0 phase 0 design preview: signed-in only (inside the app shell), sample data, nothing saved.
export const metadata = { title: "Spaces 2.0 preview · Muse", robots: { index: false, follow: false } };
export default function Page() { return <SpacesPreview />; }
