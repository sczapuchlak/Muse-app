"use client";

import { useState, type CSSProperties } from "react";
import type { MuseList, SpaceFolder } from "@/lib/lists/model";
import { EmojiButton, EmojiGlyph } from "../EmojiPicker";
import { MuseIcon } from "../MuseIcon";
import { MuseModal } from "../MuseModal";
import { createFolder, moveListToFolder, updateFolder } from "./ListsStore";
import { LookArt, LookEditor, NO_SCENE } from "./SpaceLook";
import { spaceVars } from "./cardLook";

/** A folder's colours (its own paint, else Muse's primary accent) as the CSS variables spaces use. */
export const folderVars = (f: SpaceFolder) => spaceVars({ accent: "primary", paint: f.paint });
const sceneOf = (f: SpaceFolder) => f.scene && f.scene !== NO_SCENE ? f.scene : "space";
const plural = (n: number) => `${n} space${n === 1 ? "" : "s"}`;

/**
 * The folder row above the library (the V0 preview design she chose): each folder is a soft stack of tiles in its own
 * colour, its icon or photo on the front tile, and a dashed "New folder" tile at the end. Spaces drop onto a folder.
 */
export function FolderTiles({ folders, inFolder, onOpen }: { folders: SpaceFolder[]; inFolder: (id: string) => MuseList[]; onOpen: (id: string) => void }) {
  const [drop, setDrop] = useState<string | null>(null), [naming, setNaming] = useState<string | null>(null);
  return <ul className="muse-space-folders" aria-label="Folders">
    {folders.map((f) => { const n = inFolder(f.id).length;
      return <li key={f.id} className="muse-space-folder" data-drop={drop === f.id || undefined} style={folderVars(f)}
        onDragOver={(e) => { if (e.dataTransfer.types.includes("text/muse-space")) { e.preventDefault(); setDrop(f.id); } }} onDragLeave={() => setDrop(null)}
        onDrop={(e) => { const id = e.dataTransfer.getData("text/muse-space"); setDrop(null); if (id) { e.preventDefault(); void moveListToFolder(id, f.id); } }}>
        <button type="button" className="muse-space-folder-open" onClick={() => onOpen(f.id)} aria-label={`Open folder ${f.title}, ${plural(n)}`}>
          <span className="muse-space-folder-stack" aria-hidden="true"><i /><i /><i data-front>{f.cover ? <LookArt cover={f.cover} scene={sceneOf(f)} seed={f.id} thumb /> : f.icon ? <EmojiGlyph value={f.icon} /> : null}</i></span>
          <strong>{f.title}</strong><small>{n ? plural(n) : "Empty"}</small>
        </button>
      </li>; })}
    <li className="muse-space-folder" data-new>
      {naming === null ? <button type="button" className="muse-space-folder-open" aria-label="New folder" onClick={() => setNaming("")}><MuseIcon name="plus" size={16} /><strong>New folder</strong></button>
        : <form className="muse-space-folder-open" onSubmit={(e) => { e.preventDefault(); const t = naming.trim(); setNaming(null); if (t) void createFolder(t); }}>
          <input autoFocus value={naming} maxLength={80} placeholder="Folder name" aria-label="New folder name" onChange={(e) => setNaming(e.target.value)} onBlur={(e) => e.currentTarget.form?.requestSubmit()} onKeyDown={(e) => { if (e.key === "Escape") setNaming(null); }} />
        </form>}
    </li>
  </ul>;
}

/** A folder's own header: its drawn scene or photo across the top, then its icon and name on the left, actions on the right. */
export function FolderHero({ folder, count, onBack, onDelete }: { folder: SpaceFolder; count: number; onBack: () => void; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  return <div className="muse-space-folder-hero" style={folderVars(folder)}>
    {folder.scene !== NO_SCENE || folder.cover ? <div className="muse-space-folder-band" aria-hidden="true"><LookArt cover={folder.cover} scene={sceneOf(folder)} seed={folder.id} wide /></div> : null}
    <nav className="muse-space-crumbs" aria-label="Breadcrumb"><ol><li><button type="button" className="text-button" onClick={onBack}>Spaces</button></li><li><span aria-current="page">{folder.title}</span></li></ol></nav>
    <div className="muse-space-folder-head">
      <span className="muse-space-folder-badge" aria-hidden="true">{folder.icon ? <EmojiGlyph value={folder.icon} /> : <MuseIcon name="folder" size={22} />}</span>
      <div className="muse-space-folder-copy"><p className="muse-kicker">Folder</p><h2 className="muse-space-folder-title">{folder.title}</h2><p className="small-label">{count ? plural(count) : "Empty for now"}</p></div>
      <div className="muse-space-folder-actions">
        <button type="button" className="muse-button button-ghost" onClick={() => setEditing(true)}><MuseIcon name="edit" size={14} />Edit folder</button>
        <button type="button" className="muse-button button-ghost" onClick={onDelete}><MuseIcon name="trash" size={14} />Delete</button>
      </div>
    </div>
    {editing && <FolderEditor folder={folder} onClose={() => setEditing(false)} />}
  </div>;
}

/** Name, icon and look (vibe, any colour or gradient, or a photo) for a folder. Every change saves as you make it. */
function FolderEditor({ folder, onClose }: { folder: SpaceFolder; onClose: () => void }) {
  const [name, setName] = useState(folder.title);
  const saveName = () => { const t = name.trim(); if (t && t !== folder.title) void updateFolder(folder.id, { title: t }); };
  return <MuseModal id="folder-edit" label="Edit folder" title="Edit folder" returnFocus={null} onClose={() => { saveName(); onClose(); }}>
    <div className="muse-space-folder-editor" style={folderVars(folder) as CSSProperties}>
      <div className="muse-space-folder-editor-name">
        <div className="muse-list-icon" data-empty={!folder.icon || undefined}><EmojiButton value={folder.icon} onChange={(icon) => void updateFolder(folder.id, { icon })} label="Folder icon" /></div>
        <label className="muse-field">Name<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={saveName} onKeyDown={(e) => { if (e.key === "Enter") saveName(); }} /></label>
      </div>
      <LookEditor seed={folder.id} accent="primary" paint={folder.paint} scene={folder.scene} autoScene="space" cover={folder.cover} photoOwner={folder.id} allowNone
        onPaint={(paint, accent) => void updateFolder(folder.id, { paint: paint ?? (accent && accent !== "primary" ? { kind: "solid", color: accent } : null) })} onScene={(scene) => void updateFolder(folder.id, { scene })} onCover={(cover) => updateFolder(folder.id, { cover })} />
      <div className="muse-lists-modal-actions"><button type="button" className="muse-button" onClick={() => { saveName(); onClose(); }}>Done</button></div>
    </div>
  </MuseModal>;
}
