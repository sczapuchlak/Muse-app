"use client";
import { MusePageHeader } from "../MusePageHeader";
import { Lists, ListsSaveStatus } from "./Lists";

/** Spaces 2.0: Spaces is its own destination (it used to be a tab of Mindspace). Same records, ids and behaviour. */
export function SpacesPage() {
  return <main className="muse-page muse-notes-page muse-spaces-page">
    <MusePageHeader title="Spaces" />
    <Lists />
    <footer className="muse-footer"><ListsSaveStatus /></footer>
  </main>;
}
