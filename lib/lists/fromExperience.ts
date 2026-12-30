/**
 * Spaces 2.0: copy an Inner Compass experience into a Space page, using only the general Spaces tools (sections,
 * notes, cards with fields and parts, photo blocks). The experience itself is only read, never changed.
 *
 * - Each module becomes a section with the module's own title, in the same order. Modules that sat side by side keep
 *   doing so (the space lays its sections out in two columns).
 * - Items with several details (guiding words, symbols, materials, rituals) become cards whose fields carry the
 *   module's own labels. Short writing goes in fields; writing longer than a field holds goes in a text part.
 * - Lists of single lines (intentions, mantras, embracing & releasing) become notes with the same words.
 * - Rich notes keep their formatting exactly. Links to other records keep their names (as words, not live links).
 * - Photos are planned as copies (`copies`): new files in the space's own folder, so removing one never removes the
 *   other. The caller copies the files before saving the blocks.
 */
import type { JSONContent } from "@tiptap/react";
import { modules as moduleDefs, materialCategories, mantraKinds, type Field, type ModuleType } from "../inner-compass/modules";
import type { BlockWidth, CardData, CardField, CardPart, NoteData, SpaceImage } from "./blocks";
import { BLOCK_LIMITS, validPaint } from "./blocks";

type Img = { id: string; path: string; thumbnailPath: string; width?: number; height?: number; mime?: string; caption?: string; name?: string; alt?: string };
export type ExperienceIn = { id: string; title: string; happenedOn: string | null; description: string; location: string; people: string; theme: string; tags: string[]; photos: Img[]; cover?: { preset?: string } | null };
export type ModuleIn = { id: string; type: string; title: string; position: number; width?: "half" | "full" | null; content: Record<string, unknown> };
export type PlannedSection = { key: string; title: string; icon: string | null; accent: "primary" | "secondary" | "pop" | "warm" | "info" };
export type PlannedBlock = { section: string | null; kind: "note" | "card" | "images"; width: BlockWidth; data: NoteData | CardData | { title?: string; images: SpaceImage[] } };
export type PhotoCopy = { from: Img; to: SpaceImage };
export type ExperiencePlan = { page: { title: string; icon: string; description: string | null; paint: unknown }; sections: PlannedSection[]; blocks: PlannedBlock[]; copies: PhotoCopy[] };

const icons: Record<string, string> = { words: "✨", intentions: "🌱", mantras: "💬", embrace: "🍃", symbols: "🔺", rituals: "🌙", materials: "💎", photos: "📷", notes: "🪶", discussion: "🗣️",
  discoveries: "🧭", visions: "🎨", exploration: "🔭", tarot: "🃏", dreams: "🌌", experiences: "🗺️", reflections: "📓" };
const cardIcon: Record<string, string> = { words: "sparkle", symbols: "compass", rituals: "sparkle", materials: "gem" };
const accents: PlannedSection["accent"][] = ["primary", "secondary", "pop", "warm", "info"];
/** The cover's colours, as a page gradient (the cover art itself belongs to Inner Compass). */
const coverPaint: Record<string, [string, string, string]> = { aurora: ["#071a26", "#0d4a4f", "#3fbf9a"], nocturne: ["#0f1433", "#2a1c4f", "#d8b45a"], dawn: ["#3a1d3f", "#c4677a", "#f3c18f"],
  atlas: ["#1e2a3a", "#3d4f66", "#c9b27c"], bloom: ["#5a2a4a", "#d97fa6", "#f7d6c4"], eclipse: ["#0b0b10", "#1d1a22", "#d9a441"] };

const s = (v: unknown) => typeof v === "string" ? v.trim() : "";
const p = (text: string): JSONContent => ({ type: "paragraph", content: text ? [{ type: "text", text }] : [] });
const paragraphs = (text: string): JSONContent[] => text.split(/\n{2,}|\n/).map((t) => p(t.trim())).filter((x) => x.content?.length);
const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const bullets = (lines: string[], ordered = false): JSONContent => ({ type: ordered ? "orderedList" : "bulletList", content: lines.map((l) => ({ type: "listItem", content: paragraphs(l).length ? paragraphs(l) : [p(l)] })) });
const heading = (text: string): JSONContent => ({ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text }] });
const isDoc = (v: unknown): v is JSONContent => !!v && typeof v === "object" && (v as JSONContent).type === "doc";
const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const refLabel = (r: unknown) => { const o = (r ?? {}) as Record<string, unknown>; return [s(o.label) || "Untitled", s(o.date)].filter(Boolean).join(" · "); };

/**
 * Turn an experience and its modules into a page plan. `newId` names new records; `folder` is the storage folder for
 * copied photos (the space's id), `userId` the owner (photo paths start with it).
 */
export function planFromExperience(exp: ExperienceIn, mods: ModuleIn[], opts: { userId: string; folder: string; newId?: () => string; /** Muse's material library (symbolic associations shown beside a material). */ material?: (refKey: string, name: string) => { key?: string; associations: string[] } | undefined }): ExperiencePlan {
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const copies: PhotoCopy[] = [];
  const copy = (img: Img): SpaceImage => {
    const id = newId(), ext = (img.path.match(/\.[a-z0-9]+$/i)?.[0] ?? ".jpg").toLowerCase(), base = `${opts.userId}/${opts.folder}/${id}`;
    const to: SpaceImage = { id, path: `${base}${ext}`, thumbnailPath: `${base}.thumb${(img.thumbnailPath.match(/\.[a-z0-9]+$/i)?.[0] ?? ext).toLowerCase()}`, width: img.width ?? 1200, height: img.height ?? 1200, mime: img.mime ?? "image/jpeg",
      ...(img.caption ? { caption: img.caption.slice(0, BLOCK_LIMITS.caption) } : {}) };
    copies.push({ from: img, to }); return to;
  };
  const sections: PlannedSection[] = [], blocks: PlannedBlock[] = [];

  // The experience's own details: the date in the page line; place, people, theme, tags and description in a card.
  if (exp.photos.length) blocks.push({ section: null, kind: "images", width: "half", data: { images: exp.photos.map(copy) } });
  const details: CardField[] = [
    ...(exp.happenedOn ? [{ id: "date", label: "Date", type: "date" as const, value: exp.happenedOn, role: "date" as const }] : []),
    ...(s(exp.location) ? [{ id: "location", label: "Where", type: "location" as const, value: s(exp.location), role: "location" as const }] : []),
    ...(s(exp.people) ? [{ id: "people", label: "With", type: "text" as const, value: s(exp.people) }] : []),
    ...(s(exp.theme) ? [{ id: "theme", label: "Theme", type: "text" as const, value: s(exp.theme) }] : []),
    ...(exp.tags.length ? [{ id: "tags", label: "Tags", type: "tags" as const, value: exp.tags.join(", ") }] : []),
  ];
  if (details.length > 1 || s(exp.description)) blocks.push({ section: null, kind: "card", width: "half", data: card("Details", "sparkle", exp.title, details, s(exp.description) ? [{ id: newId(), kind: "text", doc: doc(...paragraphs(s(exp.description))) }] : []) });

  const sorted = [...mods].sort((a, b) => a.position - b.position);
  sorted.forEach((m, i) => {
    const def = (moduleDefs as Record<string, (typeof moduleDefs)[ModuleType] | undefined>)[m.type];
    const key = m.id, title = (s(m.title) || def?.label || "Notes").slice(0, 80);
    sections.push({ key, title, icon: icons[m.type] ?? null, accent: accents[((def?.tone ?? i + 1) - 1) % accents.length] });
    const c = m.content ?? {}, items = (Array.isArray(c.items) ? c.items : []) as Record<string, unknown>[];
    const note = (data: NoteData) => blocks.push({ section: key, kind: "note", width: "full", data });
    switch (m.type) {
      case "notes": if (isDoc(c.text)) note({ doc: c.text }); else if (s(c.text)) note({ doc: doc(...paragraphs(s(c.text))) }); break;
      case "discussion": note({ doc: doc(...(s(c.topic) ? [heading(s(c.topic))] : []), ...(s(c.people) ? [p(`With ${s(c.people)}`)] : []), ...(isDoc(c.text) ? c.text.content ?? [] : paragraphs(s(c.text)))) }); break;
      case "photos": {
        const imgs = (Array.isArray(c.images) ? c.images : []) as Img[];
        if (imgs.length) blocks.push({ section: key, kind: "images", width: "full", data: { images: imgs.map(copy) } });
        if (s(c.caption)) note({ doc: doc(...paragraphs(s(c.caption))) });
        break;
      }
      case "intentions": case "mantras": {
        // One line each, unless an item carries more than its words (then it is a card with the module's labels).
        if (items.every((it) => lone(it, ["text", "kind"]))) {
          if (m.type === "mantras") note({ doc: doc(...items.map((it) => ({ type: "blockquote", content: [...paragraphs(s(it.text)), ...(s(it.attribution) ? [p(`— ${s(it.attribution)}`)] : [])] }))) });
          else note({ doc: doc(bullets(items.map((it) => s(it.text)).filter(Boolean), true)) });
        } else items.forEach((it) => blocks.push({ section: key, kind: "card", width: "full", data: itemCard(m.type, def?.fields ?? [], it, copy, newId) }));
        break;
      }
      case "embrace": {
        const side = (label: string, list: unknown) => { const xs = (Array.isArray(list) ? list : []) as Record<string, unknown>[];
          return xs.length ? [heading(label), bullets(xs.map((x) => [s(x.text), s(x.description), ((x.discoveries as unknown[]) ?? []).map(refLabel).join(", ")].filter(Boolean).join(" — ")))] : []; };
        const content = [...side("Embracing", c.embracing), ...side("Releasing", c.releasing)];
        if (content.length) note({ doc: doc(...content) });
        break;
      }
      case "words": case "symbols": case "rituals": case "materials":
        items.forEach((it) => blocks.push({ section: key, kind: "card", width: m.type === "materials" ? "full" : "full", data: itemCard(m.type, def?.fields ?? [], it, copy, newId, m.type === "materials" ? opts.material?.(s(it.refKey), s(it.name)) : undefined) }));
        break;
      default: {
        // Links to other records (discoveries, visions, readings, dreams…): their names, so nothing is lost.
        const refs = (Array.isArray(c.refs) ? c.refs : []) as unknown[];
        if (refs.length) note({ doc: doc(p(`From Inner Compass, linked ${def?.label.toLowerCase() ?? "records"}:`), bullets(refs.map(refLabel))) });
        else if (items.length) items.forEach((it) => blocks.push({ section: key, kind: "card", width: "full", data: itemCard(m.type, def?.fields ?? [], it, copy, newId) }));
        else { const t = textOf(c); if (t) note({ doc: doc(...paragraphs(t)) }); }
      }
    }
  });

  // A module holding just one thing becomes that thing, as its own tile (never a card inside a box); a note takes the
  // module's title. Modules with several things stay sections. Order and side-by-side layout follow the modules; the
  // page packs tiles and sections like a masonry wall, so a short one never leaves a gap beside a tall one.
  const byModule = new Map(mods.map((m) => [m.id, m]));
  for (const sec of [...sections]) {
    const own = blocks.filter((b) => b.section === sec.key);
    if (own.length !== 1) continue;
    const b = own[0];
    b.section = null; b.width = byModule.get(sec.key)?.width === "full" ? "full" : "half";
    if (b.kind === "note") { const n = b.data as NoteData; n.title = sec.title; n.doc = doc(heading(sec.title), ...(n.doc?.content ?? [])); }
    if (b.kind === "images" && !(b.data as { title?: string }).title) (b.data as { title?: string }).title = sec.title;
    sections.splice(sections.indexOf(sec), 1);
  }
  const colours = coverPaint[exp.cover?.preset ?? ""];
  return {
    page: { title: (s(exp.title) || "Untitled experience").slice(0, 120), icon: "🌙", description: exp.happenedOn ? longDate(exp.happenedOn) : null,
      paint: colours ? { kind: "gradient", gradient: { colors: colours, angle: 135 } } : null },
    sections, blocks, copies,
  };
}

/** True when an item holds nothing but the given keys (and its id). */
function lone(it: Record<string, unknown>, keys: string[]) {
  return Object.entries(it).every(([k, v]) => k === "id" || keys.includes(k) || v === undefined || v === null || v === false || v === "" || (Array.isArray(v) && !v.length));
}
function textOf(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) return v.map(textOf).filter(Boolean).join("\n");
  if (v && typeof v === "object") return Object.entries(v).filter(([k]) => !["id", "path", "thumbnailPath", "mime"].includes(k)).map(([, x]) => textOf(x)).filter(Boolean).join("\n");
  return "";
}
function card(kicker: string, icon: string, title: string, fields: CardField[], parts: CardPart[] = [], image?: SpaceImage, display: CardData["display"] = "card", preview?: string[]): CardData {
  return { preset: "info", title: title.slice(0, BLOCK_LIMITS.title), template: { id: `inner-${kicker.toLowerCase().replace(/[^a-z]+/g, "-")}`, name: kicker }, icon, display, fields: fields.slice(0, BLOCK_LIMITS.fields),
    ...(parts.length ? { parts } : {}), ...(image ? { image } : {}), ...(preview ? { preview } : {}) };
}
const kickers: Record<string, string> = { words: "Guiding word", symbols: "Symbol", rituals: "Ritual", materials: "Meaningful object", intentions: "Intention", mantras: "Mantra" };
const titleKey: Record<string, string> = { words: "word", symbols: "title", rituals: "title", materials: "name", intentions: "text", mantras: "text" };

/** One module item as a card: the title from its main field, every other filled field under the module's own label. */
function itemCard(type: string, fields: Field[], it: Record<string, unknown>, copy: (i: Img) => SpaceImage, newId: () => string, ref?: { key?: string; associations: string[] }): CardData {
  const associations = ref?.associations;
  const tk = titleKey[type] ?? fields.find((f) => f.kind === "text" || f.kind === "material")?.key ?? "title";
  const out: CardField[] = [], parts: CardPart[] = [];
  let image: SpaceImage | undefined;
  for (const f of fields) {
    if (f.key === tk) continue;
    const v = it[f.key];
    if (v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && !v.length)) continue;
    const label = f.label.slice(0, BLOCK_LIMITS.fieldLabel);
    switch (f.kind) {
      case "text": case "material": out.push({ id: f.key, label, type: "text", value: s(v).slice(0, BLOCK_LIMITS.fieldValue) }); break;
      case "textarea": {
        const t = s(v);
        if (t.length <= BLOCK_LIMITS.longValue) out.push({ id: f.key, label, type: "longtext", value: t });
        else parts.push({ id: newId(), kind: "text", title: label, doc: doc(...paragraphs(t)) });
        break;
      }
      case "richtext": if (isDoc(v)) parts.push({ id: newId(), kind: "text", title: label, doc: v }); break;
      case "date": out.push({ id: f.key, label, type: "date", value: s(v), ...(f.key === "date" ? { role: "date" as const } : {}) }); break;
      case "choice": { const opts = f.key === "category" ? materialCategories : f.key === "kind" ? mantraKinds : f.options; out.push({ id: f.key, label, type: "choice", value: opts.find((o) => o.id === v)?.label ?? s(v), options: opts.map((o) => o.label) }); break; }
      case "toggle": out.push({ id: f.key, label, type: "checkbox", value: "true" }); break;
      case "image": if (v && typeof v === "object" && typeof (v as Img).path === "string") { if (!image) image = copy(v as Img); else parts.push({ id: newId(), kind: "gallery", title: label, images: [copy(v as Img)] }); } break;
      case "images": { const imgs = (v as Img[]).filter((x) => x && typeof x.path === "string"); if (imgs.length) parts.push({ id: newId(), kind: "gallery", title: label, images: imgs.map(copy) }); break; }
      case "lines": { const lines = (v as unknown[]).map(s).filter(Boolean); if (lines.length) parts.push({ id: newId(), kind: "checklist", title: label, items: lines.map((text) => ({ id: newId(), text: text.slice(0, 500), done: false })) }); break; }
      case "refs": out.push({ id: f.key, label, type: "longtext", value: (v as unknown[]).map(refLabel).join(", ").slice(0, BLOCK_LIMITS.longValue) }); break;
      case "planner": { const o = v as Record<string, unknown>; out.push({ id: f.key, label, type: "text", value: [s(o.label), s(o.period), s(o.start)].filter(Boolean).join(" · ").slice(0, BLOCK_LIMITS.fieldValue) }); break; }
    }
  }
  if (associations?.length) out.push({ id: "associations", label: "Symbolic associations", type: "text", value: associations.join(", ").slice(0, BLOCK_LIMITS.fieldValue) });
  const title = s(it[tk]);
  const longTitle = title.length > BLOCK_LIMITS.title;
  if (longTitle) parts.unshift({ id: newId(), kind: "text", doc: doc(...paragraphs(title)) });
  // A material keeps its drawing from Muse's illustration library (any card can pick one): "art:<library key>:<category>".
  const icon = type === "materials" ? `art:${ref?.key ?? ""}:${s(it.category)}` : cardIcon[type] ?? "sparkle";
  return card(kickers[type] ?? "Item", icon, longTitle ? title.slice(0, 80) + "…" : title, out, parts, image, type === "materials" ? "row" : "card",
    type === "materials" ? out.filter((f) => ["category", "meaning", "associations"].includes(f.id)).map((f) => f.id) : undefined);
}

/** Every piece of writing in the experience (for checking that a copy left nothing behind). */
export function experienceWords(exp: ExperienceIn, mods: ModuleIn[]): string[] {
  const out: string[] = [];
  const walk = (v: unknown, key = "") => {
    if (typeof v === "string") { if (v.trim() && !["id", "path", "thumbnailPath", "mime", "refKey", "category", "kind", "name", "alt", "type", "createdOn", "date", "start", "period"].includes(key)) out.push(v.trim()); return; }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, key)); return; }
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk({ title: exp.title, description: exp.description, location: exp.location, people: exp.people, theme: exp.theme, tags: exp.tags });
  for (const m of mods) { walk(m.title, "title"); walk(m.content); }
  // A material's name is its card title (its "name" key is skipped above only for photos).
  for (const m of mods) if (m.type === "materials") for (const it of (m.content.items ?? []) as Record<string, unknown>[]) if (s(it.name)) out.push(s(it.name));
  return out.filter((x, i, all) => all.indexOf(x) === i);
}

/**
 * The finished space as database rows (one-time copy, scripts/copy-experience-to-space.mjs): a space named `title`
 * whose first page is the experience. Pure; the caller copies `copies` in storage before writing the rows.
 */
export function experienceSpaceRows(exp: ExperienceIn, mods: ModuleIn[], o: { userId: string; title: string; description: string | null; position: number; uuid: () => string;
  material?: (refKey: string, name: string) => { key?: string; associations: string[] } | undefined }) {
  const listId = o.uuid(), pageId = o.uuid(), user_id = o.userId;
  const plan = planFromExperience(exp, mods, { userId: o.userId, folder: listId, newId: o.uuid, material: o.material });
  const halves = mods.filter((x) => x.width === "half").length;
  const list = { id: listId, user_id, title: o.title.trim().slice(0, 120) || s(exp.title), description: o.description, icon: "🌙", accent: "pop", preset: "project", is_template: false, pinned: false,
    archived_at: null, start_date: null, end_date: null, fields: [], table_view: false, section_columns: halves * 2 >= mods.length && mods.length > 1 ? 2 : 0, item_group: "section", item_sort: "manual",
    show_in_daily: false, show_in_agenda: false, aspiration_id: null, position: o.position };
  const page = { id: pageId, user_id, list_id: listId, parent_id: null, title: plan.page.title, icon: plan.page.icon, description: plan.page.description, cover: null, paint: validPaint(plan.page.paint) ?? null, position: 0 };
  const ids = new Map(plan.sections.map((x) => [x.key, o.uuid()]));
  const sections = plan.sections.map((x, i) => ({ id: ids.get(x.key)!, user_id, list_id: listId, page_id: pageId, title: x.title, icon: x.icon, accent: x.accent, position: i, collapsed: false }));
  const pos = new Map<string, number>();
  const blocks = plan.blocks.map((b) => { const sid = b.section ? ids.get(b.section)! : null, k = sid ?? "", n = pos.get(k) ?? 0; pos.set(k, n + 1);
    return { id: o.uuid(), user_id, list_id: listId, page_id: pageId, section_id: sid, kind: b.kind, position: n, width: b.width, data: b.data }; });
  return { list, page, sections, blocks, copies: plan.copies };
}
