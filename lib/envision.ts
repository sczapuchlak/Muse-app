import { isHidden } from "./module-visibility";
/**
 * Life Atlas (Envision until Dec 30, 2026; the address and ids stay). Four sections: Overview, Level 10 Life (the ten
 * Life Areas and their aspirations, id "aspirations"), Visions and the Bucket List. Intentions, Reflections and Your Story
 * open from Overview as pages of their own. Inner Compass (#210) is hidden, not removed: its address still opens.
 */
export const envisionTabs = [
  { id: "overview", label: "Overview" },
  { id: "aspirations", label: "Level 10 Life" },
  { id: "vision-boards", label: "Visions" },
  { id: "bucket", label: "Bucket List" },
  { id: "inner-compass", label: "Inner Compass" },
] as const;
/** Opened from Overview, with a way back to it instead of a tab. */
export const atlasPages = [
  { id: "intentions", label: "Intentions" },
  { id: "reflections", label: "Reflections" },
  { id: "story", label: "Your Year in Motion" },
] as const;
export type AtlasPage = typeof atlasPages[number]["id"];
export type EnvisionTab = typeof envisionTabs[number]["id"] | AtlasPage;
/** The tabs offered. A hidden one still opens from its own address. */
export const visibleEnvisionTabs = envisionTabs.filter((t) => !isHidden(t.id));
export const isAtlasPage = (v: EnvisionTab): v is AtlasPage => atlasPages.some((p) => p.id === v);
export const parseEnvisionTab = (value: string | null | undefined): EnvisionTab => [...envisionTabs, ...atlasPages].find((t) => t.id === value)?.id ?? "overview";
/** Links made before Overview existed name an aspiration or an area and no view: they still open Level 10 Life. */
export const envisionView = (view: string | null | undefined, open?: string | null): EnvisionTab => !view && open ? "aspirations" : parseEnvisionTab(view);
export const tabHref = (id: EnvisionTab) => id === "overview" ? "/envision" : `/envision?view=${id}`;

/** One place for links to a period's Intentions or Reflections. `entry`: open the saved page, or ("new") start it if there is none. */
export const growthHref = (view: "intentions" | "reflections", period?: string, date?: string, entry?: "open" | "new") => `/envision?view=${view}${period ? `&period=${period}` : ""}${date ? `&date=${date}` : ""}${entry ? `&entry=${entry}` : ""}`;
export const storyHref = (period?: string, date?: string) => `/envision?view=story${period ? `&period=${period}` : ""}${date ? `&date=${date}` : ""}`;
export const aspirationHref = (id: string) => `/envision?view=aspirations&open=${id}`;
