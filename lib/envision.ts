import { isHidden } from "./module-visibility";
/**
 * Envision (#117), one compact row of sections: Life Atlas (aspirations, #190), Visions, the Bucket List, and Intentions
 * and Reflections, which moved whole from Planner. Inner Compass (#210) is hidden, not removed: its address still opens.
 * Life Atlas is the default tab; its id stays "aspirations" so links keep working.
 */
export const envisionTabs = [
  { id: "aspirations", label: "Life Atlas" },
  { id: "vision-boards", label: "Visions" },
  { id: "bucket", label: "Bucket List" },
  { id: "intentions", label: "Intentions" },
  { id: "reflections", label: "Reflections" },
  { id: "inner-compass", label: "Inner Compass" },
] as const;
export type EnvisionTab = typeof envisionTabs[number]["id"];
/** The tabs offered. A hidden one still opens from its own address. */
export const visibleEnvisionTabs = envisionTabs.filter((t) => !isHidden(t.id));
export const parseEnvisionTab = (value: string | null | undefined): EnvisionTab => envisionTabs.find((t) => t.id === value)?.id ?? "aspirations";

/** One place for links to a period's Intentions or Reflections. */
export const growthHref = (view: "intentions" | "reflections", period?: string, date?: string) => `/envision?view=${view}${period ? `&period=${period}` : ""}${date ? `&date=${date}` : ""}`;
