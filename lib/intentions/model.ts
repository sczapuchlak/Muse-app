/**
 * Planner → Intentions (#117): the forward-looking counterpart to Reflections. One page per person, period type and
 * period start, holding an ordered list of sections with the person's own words.
 *
 * One life, one system:
 * - Linked records (Aspirations, Rituals, Bucket List dreams, Tasks, Agenda events, Inner Compass discoveries) are referenced by id, never
 *   copied. Each reference keeps a small snapshot of the name (and date) as it was chosen, so renaming or deleting
 *   the record later never rewrites an older page.
 * - Nothing here writes to another module. Turning a priority into a Task is a separate, explicit action in the
 *   Planner; the page only remembers which task it made, so it can't be made twice.
 * - Parsing drops what it doesn't understand but never content it does. Hiding a section keeps its content.
 */
import type { IntentionPeriod } from "./periods";

// ---------- References to records other modules own ----------
export type RefKind = "aspiration" | "ritual" | "bucket" | "task" | "event" | "board" | "discovery";
export type Ref = { kind: RefKind; id: string; label: string; date?: string };
const refKinds: RefKind[] = ["aspiration", "ritual", "bucket", "task", "event", "board", "discovery"];

const str = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : "";
const idOk = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9-]{1,64}$/.test(v);
const recordIdOk = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_.:/-]{1,100}$/.test(v);
const dateOk = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
function ref(v: unknown, allowed: RefKind[] = refKinds): Ref | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>, kind = allowed.find((k) => k === o.kind);
  if (!kind || !recordIdOk(o.id)) return undefined;
  return { kind, id: o.id, label: str(o.label, 200) || "Untitled", ...(dateOk(o.date) ? { date: o.date } : {}) };
}

// ---------- Sections ----------
export const writingPrompts = {
  intention: "What do I want this chapter of my life to feel like?",
  promise: "A mantra, a reminder or a promise worth keeping.",
  vision: "Picture this year going beautifully. What does it look like?",
  custom: "",
} as const;
export type WritingPrompt = keyof typeof writingPrompts;
export const listPrompts = {
  matters: "The few things that matter most.",
  try: "Experiments, experiences, things to learn, little challenges.",
  milestones: "The steps that would tell you it's working.",
  growth: "Who you're growing into, and how.",
  simplify: "What to let go of, pause or make easier.",
  areas: "The parts of life you want to tend to.",
  custom: "",
} as const;
export type ListPrompt = keyof typeof listPrompts;

export type TextItem = { id: string; text: string };
export type PriorityItem = { id: string; text: string; ref?: Ref; taskId?: string };
export type ForwardItem = { id: string; text: string; event?: Ref };
export type LinkItem = { id: string; ref: Ref; note: string };
export type SectionContent = {
  theme: { word: string; text: string };
  /** `question` (#130): the prompt this section answers, kept on the page so later edits to the library never rewrite it. */
  writing: { prompt: WritingPrompt; text: string; question?: string };
  list: { prompt: ListPrompt; items: TextItem[]; question?: string };
  priorities: { items: PriorityItem[] };
  forward: { items: ForwardItem[] };
  aspirations: { items: LinkItem[] };
  rituals: { items: LinkItem[] };
  bucket: { items: LinkItem[] };
  /** #118: Vision Boards shown on the page (references; the board itself stays in Envision). */
  boards: { items: LinkItem[] };
  /** #210: values and character qualities from Inner Compass to honor this period (references; never copied or scored). */
  compass: { items: LinkItem[] };
};
export type SectionType = keyof SectionContent;
export type IntentionSection<T extends SectionType = SectionType> = { id: string; type: T; title: string; hidden?: boolean; collapsed?: boolean; content: SectionContent[T] };

/** How many entries a section holds. Priorities stay three to five, like a paper planner page. */
export const MAX_ITEMS: Record<Exclude<SectionType, "theme" | "writing">, number> = { list: 12, priorities: 5, forward: 12, aspirations: 12, rituals: 12, bucket: 12, boards: 3, compass: 8 };
export const MAX_SECTIONS = 30;

/** The sections a person can add. `key` names a section kind (a type plus its prompt). */
export const sectionKinds = [
  { key: "intention", glyph: "crescent", tone: 7, type: "writing", prompt: "intention", title: "My intention", emoji: "🌙", hint: "What this chapter should feel like." },
  { key: "theme", glyph: "sparkle", tone: 2, type: "theme", title: "Theme", emoji: "✨", hint: "A word or theme to carry with you." },
  { key: "priorities", glyph: "target", tone: 1, type: "priorities", title: "Top priorities", emoji: "🎯", hint: "Three to five areas of focus." },
  { key: "forward", glyph: "gift", tone: 4, type: "forward", title: "Things I'm looking forward to", emoji: "🎟️", hint: "Plans, events and little excitements." },
  { key: "aspirations", glyph: "seedling", tone: 3, type: "aspirations", title: "Aspirations I'm nurturing", emoji: "🌱", hint: "Choose from your aspirations in Level 10 Life." },
  { key: "rituals", glyph: "repeat", tone: 6, type: "rituals", title: "Habits & rituals to focus on", emoji: "🔁", hint: "Choose rituals to give extra care." },
  { key: "bucket", glyph: "map", tone: 5, type: "bucket", title: "Bucket List experiences", emoji: "🗺️", hint: "Dreams from your Bucket List to chase." },
  { key: "boards", glyph: "palette", tone: 8, type: "boards", title: "Vision board", emoji: "🖼️", hint: "Show one of your Visions." },
  { key: "compass", glyph: "compass", tone: 6, type: "compass", title: "Values & qualities to honor", emoji: "🧭", hint: "Choose from your Inner Compass." },
  { key: "try", glyph: "potion", tone: 2, type: "list", prompt: "try", title: "Things I want to try", emoji: "🧪", hint: "Experiments and new experiences." },
  { key: "promise", glyph: "key", tone: 7, type: "writing", prompt: "promise", title: "A promise to myself", emoji: "🤞", hint: "A mantra or a commitment." },
  { key: "matters", glyph: "heart", tone: 4, type: "list", prompt: "matters", title: "What matters most", emoji: "💗", hint: "The few things that count." },
  { key: "milestones", glyph: "milestone", tone: 3, type: "list", prompt: "milestones", title: "Milestones", emoji: "🪜", hint: "Steps that show it's working." },
  { key: "growth", glyph: "leaf", tone: 1, type: "list", prompt: "growth", title: "Personal growth", emoji: "🌿", hint: "Who you're growing into." },
  { key: "simplify", glyph: "summit", tone: 6, type: "list", prompt: "simplify", title: "What to simplify", emoji: "🍃", hint: "What to let go of or pause." },
  { key: "areas", glyph: "compass", tone: 5, type: "list", prompt: "areas", title: "Life areas to nurture", emoji: "🌈", hint: "Health, love, home, work, play…" },
  { key: "vision", glyph: "telescope", tone: 8, type: "writing", prompt: "vision", title: "Personal vision", emoji: "🔭", hint: "The big picture, in your words." },
  { key: "custom-list", glyph: "list", tone: 2, type: "list", prompt: "custom", title: "My own list", emoji: "📝", hint: "A list with your own title." },
  { key: "custom-writing", glyph: "quill", tone: 7, type: "writing", prompt: "custom", title: "Notes to self", emoji: "✍️", hint: "Write anything." },
] as const satisfies readonly { key: string; glyph: string; tone: number; type: SectionType; prompt?: string; title: string; emoji: string; hint: string }[];
export type SectionKindKey = typeof sectionKinds[number]["key"];
export const sectionKind = (key: SectionKindKey) => sectionKinds.find((k) => k.key === key)!;
/** The kind a saved section belongs to (for its emoji and hint). */
export function kindOf(s: IntentionSection) {
  const prompt = s.type === "writing" || s.type === "list" ? (s.content as { prompt: string }).prompt : undefined;
  return sectionKinds.find((k) => k.type === s.type && (!("prompt" in k) || k.prompt === prompt)) ?? sectionKinds[0];
}

export function emptyContent(key: SectionKindKey): SectionContent[SectionType] {
  const k = sectionKind(key);
  switch (k.type) {
    case "theme": return { word: "", text: "" };
    case "writing": return { prompt: k.prompt, text: "" };
    case "list": return { prompt: k.prompt, items: [] };
    default: return { items: [] };
  }
}
export function newSection(key: SectionKindKey, id: string, title?: string): IntentionSection {
  const k = sectionKind(key);
  return { id, type: k.type, title: (title ?? k.title).slice(0, 60), content: emptyContent(key) };
}

/** A prompt from the library or the person's own prompts, added to a page as its own section. */
export function promptSection(p: { kind: "writing" | "list"; title: string; question: string }, id: string): IntentionSection {
  const title = p.title.trim().slice(0, 60) || "A question for me", question = p.question.trim().slice(0, MAX_QUESTION);
  return p.kind === "list"
    ? { id, type: "list", title, content: { prompt: "custom", items: [], question } }
    : { id, type: "writing", title, content: { prompt: "custom", text: "", question } };
}

// ---------- One default template per period (#117 §8) ----------
type Seed = { key: SectionKindKey; title?: string };
export const templates: Record<IntentionPeriod, { name: string; tagline: string; seeds: Seed[] }> = {
  week: { name: "The Week Ahead", tagline: "Short and practical: what matters, what's first, what's fun.", seeds: [
    { key: "intention", title: "A little intention" }, { key: "priorities", title: "This week's priorities" },
    { key: "matters", title: "What matters most" }, { key: "forward", title: "Looking forward to" },
  ] },
  month: { name: "A New Chapter", tagline: "The classic opening page: a theme, priorities and the life around them.", seeds: [
    { key: "theme", title: "This month's theme" }, { key: "intention", title: "My intention" }, { key: "priorities", title: "Top priorities" },
    { key: "aspirations" }, { key: "forward" }, { key: "rituals", title: "Rituals to focus on" }, { key: "try" }, { key: "promise" },
  ] },
  quarter: { name: "The Season Ahead", tagline: "Strategic and growth-minded: where you're headed and what to drop.", seeds: [
    { key: "theme", title: "The season ahead" }, { key: "aspirations", title: "Key aspirations" }, { key: "milestones" },
    { key: "growth" }, { key: "priorities", title: "What to prioritize" }, { key: "simplify" },
  ] },
  year: { name: "The Year I'm Imagining", tagline: "Big-picture: a word, a vision and the dreams worth chasing.", seeds: [
    { key: "theme", title: "Word of the year" }, { key: "vision" }, { key: "aspirations", title: "Major aspirations" },
    { key: "bucket", title: "Bucket List experiences" }, { key: "areas" }, { key: "promise" },
  ] },
};
// ---------- Layouts: a period's own page, and three that work for any of them ----------
export type IntentionLayoutId = "week-ahead" | "new-chapter" | "season-ahead" | "year-imagined" | "focus-flourish" | "essentials" | "blank";
export type IntentionLayout = { id: IntentionLayoutId; name: string; tagline: string; glyph: string; tone: number; seeds: Seed[] };
export const intentionLayouts: IntentionLayout[] = [
  { id: "week-ahead", glyph: "calendar", tone: 6, ...templates.week }, { id: "new-chapter", glyph: "openbook", tone: 2, ...templates.month },
  { id: "season-ahead", glyph: "leaf", tone: 1, ...templates.quarter }, { id: "year-imagined", glyph: "telescope", tone: 7, ...templates.year },
  { id: "focus-flourish", name: "Focus & Flourish", tagline: "Where your energy goes, and what helps you bloom.", glyph: "seedling", tone: 3, seeds: [
    { key: "theme", title: "My focus" }, { key: "priorities" }, { key: "aspirations" }, { key: "growth", title: "How I want to flourish" }, { key: "rituals" }] },
  { id: "essentials", name: "The Essentials", tagline: "One intention, a few priorities. Done.", glyph: "checklist", tone: 5, seeds: [{ key: "intention" }, { key: "priorities" }, { key: "matters" }] },
  { id: "blank", name: "Blank Canvas", tagline: "Start empty and add only what helps.", glyph: "plus", tone: 8, seeds: [] },
];
export const ownLayout: Record<IntentionPeriod, IntentionLayoutId> = { week: "week-ahead", month: "new-chapter", quarter: "season-ahead", year: "year-imagined" };
export const intentionLayout = (id: string) => intentionLayouts.find((l) => l.id === id);
/** The four on show: the period's own page first. Every other layout is in All layouts. */
export const featuredIntentionLayouts = (period: IntentionPeriod) => [ownLayout[period], "focus-flourish", "essentials", "blank"].map((id) => intentionLayout(id)!);
export const seedIntentionLayout = (id: IntentionLayoutId, makeId: () => string = () => crypto.randomUUID()) => intentionLayout(id)!.seeds.map((s) => newSection(s.key, makeId(), s.title));
/** Changing layout keeps every section with words in it: each fills the matching empty section, or follows the new ones. */
export function switchIntentionLayout(current: IntentionSection[], to: IntentionLayoutId, makeId: () => string = () => crypto.randomUUID()) {
  const next = seedIntentionLayout(to, makeId), used = new Set<string>(), kept: IntentionSection[] = [];
  for (const s of current) {
    if (!hasContent(s)) continue;
    const i = (s.content as { question?: string }).question ? -1 : next.findIndex((n) => !used.has(n.id) && kindOf(n).key === kindOf(s).key);
    if (i >= 0) { next[i] = s; used.add(s.id); } else kept.push(s);
  }
  return { sections: [...next, ...kept].slice(0, Math.max(MAX_SECTIONS, used.size + kept.length)), carried: kept.map((s) => s.title), merged: used.size };
}

export function seedSections(period: IntentionPeriod, makeId: () => string = () => crypto.randomUUID()): IntentionSection[] {
  return templates[period].seeds.map((s) => newSection(s.key, makeId(), s.title));
}

// ---------- Parsing (the database holds JSON; the app is the validator) ----------
export const MAX_QUESTION = 280;
const question = (v: unknown) => { const q = str(v, MAX_QUESTION).trim(); return q ? { question: q } : {}; };
const items = (v: unknown, max: number) => (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && idOk((x as Record<string, unknown>).id)).slice(0, max);
function parseContent(type: SectionType, v: unknown): SectionContent[SectionType] {
  const o = v && typeof v === "object" ? v as Record<string, unknown> : {};
  switch (type) {
    case "theme": return { word: str(o.word, 60), text: str(o.text, 2000) };
    case "writing": return { prompt: (Object.keys(writingPrompts) as WritingPrompt[]).find((p) => p === o.prompt) ?? "custom", text: str(o.text, 8000), ...question(o.question) };
    case "list": return { prompt: (Object.keys(listPrompts) as ListPrompt[]).find((p) => p === o.prompt) ?? "custom", items: items(o.items, MAX_ITEMS.list).map((x) => ({ id: x.id as string, text: str(x.text, 300) })), ...question(o.question) };
    case "priorities": return { items: items(o.items, MAX_ITEMS.priorities).map((x) => { const r = ref(x.ref, ["aspiration", "task"]); return { id: x.id as string, text: str(x.text, 200), ...(r ? { ref: r } : {}), ...(recordIdOk(x.taskId) ? { taskId: x.taskId } : {}) }; }) };
    case "forward": return { items: items(o.items, MAX_ITEMS.forward).map((x) => { const e = ref(x.event, ["event"]); return { id: x.id as string, text: str(x.text, 200), ...(e ? { event: e } : {}) }; }) };
    case "aspirations": case "rituals": case "bucket": case "boards": case "compass": {
      const kind: RefKind = type === "aspirations" ? "aspiration" : type === "rituals" ? "ritual" : type === "boards" ? "board" : type === "compass" ? "discovery" : "bucket";
      return { items: items(o.items, MAX_ITEMS[type]).flatMap((x) => { const r = ref(x.ref, [kind]); return r ? [{ id: x.id as string, ref: r, note: str(x.note, 300) }] : []; }) };
    }
  }
}
const sectionTypes: SectionType[] = ["theme", "writing", "list", "priorities", "forward", "aspirations", "rituals", "bucket", "boards", "compass"];
export function parseSections(v: unknown): IntentionSection[] {
  const seen = new Set<string>(), out: IntentionSection[] = [];
  for (const raw of Array.isArray(v) ? v : []) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>, type = sectionTypes.find((t) => t === o.type);
    if (!type || !idOk(o.id) || seen.has(o.id)) continue;
    seen.add(o.id);
    const section: IntentionSection = { id: o.id, type, title: str(o.title, 60), content: parseContent(type, o.content) };
    if (!section.title) section.title = kindOf(section).title;
    if (o.hidden === true) section.hidden = true;
    if (o.collapsed === true) section.collapsed = true;
    out.push(section);
    if (out.length >= MAX_SECTIONS) break;
  }
  return out;
}

/** Whether a section holds anything the person wrote or chose. */
export function hasContent(s: IntentionSection): boolean {
  const c = s.content as Record<string, unknown>;
  if (s.type === "theme") return !!(c.word as string).trim() || !!(c.text as string).trim();
  if (s.type === "writing") return !!(c.text as string).trim();
  const list = c.items as Record<string, unknown>[];
  return list.some((it) => !!it.ref || !!it.event || !!it.taskId || (typeof it.text === "string" && !!it.text.trim()) || (typeof it.note === "string" && !!it.note.trim()));
}
export const pageHasContent = (sections: IntentionSection[]) => sections.some(hasContent);

// ---------- Layout changes (pure; never lose content) ----------
export function moveSection(list: IntentionSection[], id: string, by: -1 | 1): IntentionSection[] {
  const i = list.findIndex((s) => s.id === id), j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const next = [...list];[next[i], next[j]] = [next[j], next[i]];
  return next;
}
/** Removing a section with content needs explicit confirmation; hiding is always safe. */
export function removeSection(list: IntentionSection[], id: string, confirmed = false): { sections: IntentionSection[]; needsConfirmation: boolean } {
  const s = list.find((x) => x.id === id);
  if (!s) return { sections: list, needsConfirmation: false };
  if (hasContent(s) && !confirmed) return { sections: list, needsConfirmation: true };
  return { sections: list.filter((x) => x.id !== id), needsConfirmation: false };
}
export const canAddItem = (type: SectionType, count: number) => type === "theme" || type === "writing" ? false : count < MAX_ITEMS[type];
/** Ids already chosen in a linking section, so a record isn't added twice. */
export const chosenIds = (s: IntentionSection<"aspirations" | "rituals" | "bucket" | "boards" | "compass">) => new Set(s.content.items.map((i) => i.ref.id));

/** Display for a reference: the name as it was chosen, plus what changed since (renamed or no longer there). */
export function refStatus(r: Ref, live: { label: string } | undefined): { label: string; note?: string; missing: boolean } {
  if (!live) return { label: r.label, note: "no longer there", missing: true };
  return live.label.trim() && live.label !== r.label ? { label: r.label, note: `now “${live.label}”`, missing: false } : { label: r.label, missing: false };
}

// ---------- Reading a page at a glance (history, Overview, Your Story) ----------
const clip = (t: string, max: number) => { const x = t.replace(/\s+/g, " ").trim(); return x.length > max ? `${x.slice(0, max - 1).trimEnd()}…` : x; };
const shownSections = (sections: IntentionSection[]) => sections.filter((s) => !s.hidden && hasContent(s));
/** The page's own theme word, when it has one. */
export const intentionTheme = (sections: IntentionSection[]) => shownSections(sections).filter((s) => s.type === "theme").map((s) => (s.content as SectionContent["theme"]).word.trim()).find(Boolean) ?? "";
const intentionWriting = (sections: IntentionSection[]) => { const w = shownSections(sections).filter((s) => s.type === "writing"), first = w.find((s) => (s.content as SectionContent["writing"]).prompt === "intention") ?? w[0]; return first ? (first.content as SectionContent["writing"]).text : ""; };
const firstItems = (sections: IntentionSection[]) => { for (const type of ["priorities", "list", "forward", "aspirations", "rituals", "bucket", "boards", "compass"] as SectionType[]) for (const s of shownSections(sections)) if (s.type === type) {
  const xs = (s.content as { items: { text?: string; ref?: Ref; event?: Ref }[] }).items.map((i) => (i.text?.trim() || i.ref?.label || i.event?.label || "")).filter(Boolean); if (xs.length) return xs.slice(0, 3).map((x) => clip(x, 40)).join(" · "); } return ""; };
/** One line from what was really written: the theme, else the intention itself, else the first few priorities. */
export const intentionHeadline = (sections: IntentionSection[], max = 120) => clip(intentionTheme(sections) || intentionWriting(sections) || shownSections(sections).filter((s) => s.type === "theme").map((s) => (s.content as SectionContent["theme"]).text).find(Boolean) || firstItems(sections), max);
/** A second line that doesn't repeat the headline. */
export const intentionDetail = (sections: IntentionSection[], max = 160) => { const head = intentionHeadline(sections, 9999); return [intentionWriting(sections), firstItems(sections)].map((x) => clip(x, max)).find((x) => x && x !== clip(head, max)) ?? ""; };
