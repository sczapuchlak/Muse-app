"use client";
import { useSearchParams } from "next/navigation";
import { MusePageHeader } from "../MusePageHeader";
import { Lists, ListsSaveStatus } from "./Lists";
import "../design/MuseCanvas.css";

/** Spaces 2.0: Spaces is its own destination (it used to be a tab of Mindspace). Same records, ids and behaviour. */
export function SpacesPage() {
  const params = useSearchParams(), inside = params.has("list") || params.has("folder");
  return <main className="muse-page muse-notes-page muse-spaces-page">
    <MusePageHeader title="Spaces" description={inside ? undefined : "A space for everything you’re planning"} />
    <Lists />
    <footer className="muse-footer"><ListsSaveStatus /></footer>
  </main>;
}
