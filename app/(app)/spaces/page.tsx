import { Suspense } from "react";
import { SpacesPage } from "@/components/lists/SpacesPage";
export const metadata = { title: "Spaces · Muse" };
export default function Page() { return <Suspense fallback={null}><SpacesPage /></Suspense>; }
