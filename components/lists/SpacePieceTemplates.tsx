"use client";
/**
 * Spaces 2.0: your own section and page templates. Saving makes a snapshot; using one makes an independent copy
 * (see lib/lists/templates.ts). Whole-space templates live in the library's Templates tab as before.
 */
import { useState } from "react";
import { MuseMark } from "@/components/design/MuseHeading";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { deleteSpaceTemplate, renameSpaceTemplate, saveSpaceTemplate, templateFits, useLists, applySpaceTemplate } from "./ListsStore";
import type { SpaceTemplate, TemplateKind } from "@/lib/lists/templates";

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** "2 subpages · 3 sections · 5 cards" */
export function templateSummary(t: SpaceTemplate) {
  const p = t.payload, cards = p.blocks.filter((b) => b.kind === "card").length, other = p.blocks.filter((b) => b.kind !== "card" && b.kind !== "checklist").length;
  return [t.kind === "page" && p.pages.length > 1 ? plural(p.pages.length - 1, "subpage") : "", p.sections.length && t.kind === "page" ? plural(p.sections.length, "section") : "",
    cards ? plural(cards, "card") : "", other ? plural(other, "block") : "", p.items.length ? plural(p.items.length, "checklist item") : ""].filter(Boolean).join(" · ") || "Empty";
}
const Mark = ({ t }: { t: Pick<SpaceTemplate, "kind" | "icon"> }) => t.icon && !/^[a-z-]+$/.test(t.icon)
  ? <span className="muse-space-piece-emoji" aria-hidden="true">{t.icon}</span>
  : <MuseMark icon={t.kind === "page" ? "page" : "columns"} tone={t.kind === "page" ? 4 : 6} size="sm" />;

/** Name a section or page template and choose whether what's written comes along. */
export function SavePieceTemplate({ kind, sourceId, suggested, onClose }: { kind: TemplateKind; sourceId: string; suggested: string; onClose: () => void }) {
  const [name, setName] = useState(suggested), [filled, setFilled] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [saved, setSaved] = useState(false);
  const what = kind === "page" ? "page" : "section";
  return <MuseModal id="space-save-piece" label={`Save ${what} as template`} title={`Save ${what} as a template`} returnFocus={null} onClose={onClose}>
    {saved ? <div className="muse-space-tpl-edit" data-saved>
      <p><b>“{name.trim() || suggested}” is saved.</b> Use it from <b>+ Add → From a template</b> on any page, in any space. Editing this {what} won’t change the template, and the template won’t change this {what}.</p>
      <div className="muse-space-edit-foot"><button type="button" className="muse-button muse-space-done" autoFocus onClick={onClose}>Done</button></div>
    </div>
    : <form className="muse-space-tpl-edit" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); try { if (!(await saveSpaceTemplate(kind, sourceId, name.trim() || suggested, filled))) throw Error(); setSaved(true); } catch { setError("That template didn’t save. Please try again."); } finally { setBusy(false); } }}>
      <label className="muse-space-field" data-wide><span>Template name</span><input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={kind === "page" ? "Gathering, Room plan, City day…" : "Packing, Daily plan…"} /></label>
      <fieldset className="muse-space-piece-choice">
        <legend className="editor-label">What comes along</legend>
        <label data-on={!filled || undefined}><input type="radio" name="piece-filled" checked={!filled} onChange={() => setFilled(false)} /><span><b>Just the layout</b><small>{kind === "page" ? "Subpages, sections, " : "Its "}blocks, card fields, colours and gradients, with nothing filled in</small></span></label>
        <label data-on={filled || undefined}><input type="radio" name="piece-filled" checked={filled} onChange={() => setFilled(true)} /><span><b>Everything as it is</b><small>Also what’s written: notes, card details, checklist items{kind === "page" ? ", photos and covers" : " and photos"}. Ticks start fresh.</small></span></label>
      </fieldset>
      <p className="small-label">A template is a separate copy. Anything made from it is its own, too: nothing stays linked.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="muse-space-edit-foot"><button type="button" className="muse-button button-ghost" onClick={onClose}>Cancel</button><button type="submit" className="muse-button muse-space-done" disabled={busy}>{busy ? "Saving…" : "Save template"}</button></div>
    </form>}
  </MuseModal>;
}

/** + Add → From a template: pick a section or page template and where it goes. */
export function UsePieceTemplate({ listId, pageId, canSubpage, pages, today, onDone, onClose }: { listId: string; pageId: string | null; canSubpage: boolean; pages: boolean; today: string; onDone: (made: { kind: TemplateKind; id: string }) => void; onClose: () => void }) {
  const { spaceTemplates } = useLists(), [tab, setTab] = useState<"all" | TemplateKind>("all"), [busy, setBusy] = useState("");
  const shown = spaceTemplates.filter((t) => (tab === "all" || t.kind === tab) && (pages || t.kind === "section"));
  const use = async (t: SpaceTemplate, under: string | null) => { setBusy(t.id); try { const id = await applySpaceTemplate(t.id, listId, under, today); if (id) onDone({ kind: t.kind, id }); } finally { setBusy(""); } };
  return <MuseModal id="space-use-piece" label="Add from a template" title="Add from a template" returnFocus={null} onClose={onClose} size="auto">
    <div className="muse-space-piece-pick">
      {spaceTemplates.length > 0 && <div className="muse-segmented" role="group" aria-label="Show">{(["all", "section", "page"] as const).map((x) => <button key={x} type="button" aria-pressed={tab === x} onClick={() => setTab(x)}>{x === "all" ? "All" : x === "section" ? "Sections" : "Pages"}</button>)}</div>}
      {shown.length ? <ul className="muse-space-piece-list">{shown.map((t) => <li key={t.id}>
        <Mark t={t} />
        <span><strong>{t.name}</strong><small>{t.kind === "page" ? "Page" : "Section"} · {templateSummary(t)}{t.filled ? " · with content" : ""}</small></span>
        <span className="muse-space-piece-actions">
          {t.kind === "section" ? <button type="button" className="muse-button" disabled={!!busy} onClick={() => void use(t, pageId)}>{busy === t.id ? "Adding…" : "Add here"}</button>
            : <>
              <button type="button" className="muse-button" disabled={!!busy || !templateFits(t, null)} onClick={() => void use(t, null)}>{busy === t.id ? "Adding…" : "Add as page"}</button>
              {canSubpage && pageId && <button type="button" className="muse-button button-ghost" disabled={!!busy || !templateFits(t, pageId)} title={templateFits(t, pageId) ? "Inside this page" : "Too many levels of subpages to go here"} onClick={() => void use(t, pageId)}>As subpage</button>}
            </>}
        </span>
      </li>)}</ul>
        : <div className="muse-space-piece-empty"><MuseMark icon="bookmark" tone={3} size="md" /><p><b>No {tab === "page" ? "page" : tab === "section" ? "section" : "section or page"} templates yet.</b> Open any section’s or page’s <b>⋯</b> menu and choose <b>Save as template</b>. It’ll be here, in every space.</p></div>}
      <p className="small-label">Each one adds a fresh copy you can change freely. The template stays as it is.</p>
    </div>
  </MuseModal>;
}

/** The library's Templates tab: section and page templates, with rename and delete. */
export function PieceTemplateShelf() {
  const { spaceTemplates, spaceTemplatesReady } = useLists(), [renaming, setRenaming] = useState<SpaceTemplate | null>(null), [name, setName] = useState(""), [confirm, setConfirm] = useState<SpaceTemplate | null>(null);
  if (!spaceTemplatesReady) return null;
  return <section className="muse-space-piece-shelf" aria-labelledby="piece-shelf-title">
    <h2 id="piece-shelf-title" className="muse-kicker">Section &amp; page templates</h2>
    {spaceTemplates.length ? <ul className="muse-space-piece-list">{spaceTemplates.map((t) => <li key={t.id}>
      <Mark t={t} />
      <span><strong>{t.name}</strong><small>{t.kind === "page" ? "Page" : "Section"} · {templateSummary(t)}{t.filled ? " · with content" : ""}</small></span>
      <span className="muse-space-piece-actions">
        <button type="button" className="muse-lists-mini" aria-label={`Rename ${t.name}`} title="Rename" onClick={() => { setRenaming(t); setName(t.name); }}><MuseIcon name="edit" size={14} /></button>
        <button type="button" className="muse-lists-mini" aria-label={`Delete ${t.name}`} title="Delete" onClick={() => setConfirm(t)}><MuseIcon name="trash" size={14} /></button>
      </span>
    </li>)}</ul> : <p className="small-label">Save any section or page as a template from its <b>⋯</b> menu, then add it anywhere with <b>+ Add → From a template</b>.</p>}
    {renaming && <MuseModal id="space-rename-piece" label="Rename template" title="Rename template" returnFocus={null} onClose={() => setRenaming(null)}>
      <form className="muse-space-tpl-edit" onSubmit={(e) => { e.preventDefault(); void renameSpaceTemplate(renaming.id, name); setRenaming(null); }}>
        <label className="muse-space-field" data-wide><span>Name</span><input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <div className="muse-space-edit-foot"><button type="button" className="muse-button button-ghost" onClick={() => setRenaming(null)}>Cancel</button><button type="submit" className="muse-button muse-space-done" disabled={!name.trim()}>Save</button></div>
      </form>
    </MuseModal>}
    {confirm && <MuseModal id="space-delete-piece" label="Delete template?" returnFocus={null} onClose={() => setConfirm(null)}>
      <h2>Delete “{confirm.name}”?</h2><p>Anything you already made from it stays exactly as it is.</p>
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { void deleteSpaceTemplate(confirm.id); setConfirm(null); }}>Delete template</button><button type="button" className="muse-button button-ghost" onClick={() => setConfirm(null)}>Keep it</button></div>
    </MuseModal>}
  </section>;
}
