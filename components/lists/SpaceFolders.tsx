"use client";

import { useRef, useState, type CSSProperties } from "react";
import type { MuseList, SpaceFolder } from "@/lib/lists/model";
import { EmojiButton, EmojiGlyph } from "../EmojiPicker";
import { MuseIcon } from "../MuseIcon";
import { GlassPopover } from "../GlassPopover";
import { MuseModal } from "../MuseModal";
import { SpaceHead } from "./SpaceHead";
import { moveListToFolder, updateFolder } from "./ListsStore";
import { LookArt, LookEditor, NO_SCENE } from "./SpaceLook";
import { spaceVars } from "./cardLook";

/** A folder's colours (its own paint, else Muse's primary accent) as the CSS variables spaces use. */
export const folderVars = (f: SpaceFolder) => spaceVars({ accent: "primary", paint: f.paint });
const sceneOf = (f: SpaceFolder) => f.scene && f.scene !== NO_SCENE ? f.scene : "space";
const plural = (n: number) => `${n} space${n === 1 ? "" : "s"}`;

/** Folders in the library grid: a soft stack of tiles in the folder's own colour. Spaces drop onto one. */
export function FolderTiles({ folders, inFolder, onOpen }: { folders: SpaceFolder[]; inFolder: (id: string) => MuseList[]; onOpen: (id: string) => void }) {
  const [drop, setDrop] = useState<string | null>(null);
  return <>{folders.map((f) => { const n = inFolder(f.id).length;
    return <li key={f.id} className="muse-spacelib-folder" data-drop={drop === f.id || undefined} style={folderVars(f)}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("text/muse-space")) { e.preventDefault(); setDrop(f.id); } }} onDragLeave={() => setDrop(null)}
      onDrop={(e) => { const id = e.dataTransfer.getData("text/muse-space"); setDrop(null); if (id) { e.preventDefault(); void moveListToFolder(id, f.id); } }}>
      <button type="button" onClick={() => onOpen(f.id)} aria-label={`Open folder ${f.title}, ${plural(n)}`}>
        <span className="muse-spacelib-stack" aria-hidden="true"><i /><i /><i data-front>{f.cover ? <LookArt cover={f.cover} scene={sceneOf(f)} seed={f.id} thumb /> : f.icon ? <EmojiGlyph value={f.icon} /> : null}</i></span>
        <span className="muse-spacelib-text"><strong>{f.title}</strong><small>Folder · {n ? plural(n) : "empty"}</small></span>
      </button>
    </li>; })}</>;
}

/** A folder's own header: the same compact header as a space, with its actions in one menu. */
export function FolderHero({ folder, count, onBack, onDelete }: { folder: SpaceFolder; count: number; onBack: () => void; onDelete: () => void }) {
  const [editing, setEditing] = useState(false), [menu, setMenu] = useState(false), more = useRef<HTMLButtonElement>(null);
  return <div className="muse-space" style={folderVars(folder)}>
    <nav className="muse-space-crumbs" aria-label="Breadcrumb"><ol><li><button type="button" className="text-button" onClick={onBack}>Spaces</button></li><li><span aria-current="page">{folder.title}</span></li></ol></nav>
    <SpaceHead art={folder.scene !== NO_SCENE || folder.cover ? <LookArt cover={folder.cover} scene={sceneOf(folder)} seed={folder.id} wide /> : null}
      icon={<span className="muse-space-head-badge" aria-hidden="true">{folder.icon ? <EmojiGlyph value={folder.icon} /> : <MuseIcon name="folder" size={24} />}</span>}
      title={<h2 className="muse-list-title">{folder.title}</h2>} description={<p className="muse-list-desc">Folder · {count ? plural(count) : "empty for now"}</p>}
      actions={<button ref={more} type="button" className="muse-space-head-more" aria-label={`Options for ${folder.title}`} aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)}><MuseIcon name="more" size={18} /></button>}>
      <GlassPopover id="folder-actions" label={`Options for ${folder.title}`} open={menu} anchorRef={more} onClose={() => setMenu(false)} width={210} align="end" bare>
        <div className="popover-choice-list muse-list-section-menu">
          <button type="button" className="popover-choice" onClick={() => { setMenu(false); setEditing(true); }}><span><MuseIcon name="edit" size={15} />Edit folder</span></button>
          <button type="button" className="popover-choice" data-destructive onClick={() => { setMenu(false); onDelete(); }}><span><MuseIcon name="trash" size={15} />Delete folder…</span></button>
        </div>
      </GlassPopover>
    </SpaceHead>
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
