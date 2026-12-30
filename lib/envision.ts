import { isHidden } from "./module-visibility";
/**
 * Envision (#117), in two parts (Spaces 2.0 plan C1): My Vision holds Life Atlas (aspirations, #190), Visions and the
 * Bucket List; My Growth holds Intentions and Reflections, moved whole from Planner. Inner Compass (#210) is hidden,
 * not removed: its address still opens. Life Atlas is the default tab; its id stays "aspirations" so links keep working.
 */
export const envisionTabs = [
  { id: "aspirations", label: "Life Atlas", group: "My Vision" },
  { id: "vision-boards", label: "Visions", group: "My Vision" },
  { id: "bucket", label: "Bucket List", group: "My Vision" },
  { id: "intentions", label: "Intentions", group: "My Growth" },
  { id: "reflections", label: "Reflections", group: "My Growth" },
  { id: "inner-compass", label: "Inner Compass", group: "My Growth" },
] as const;
export const envisionGroups = ["My Vision", "My Growth"] as const;
export type EnvisionTab = typeof envisionTabs[number]["id"];
/** The tabs offered. A hidden one still opens from its own address. */
export const visibleEnvisionTabs = envisionTabs.filter((t) => !isHidden(t.id));
export const parseEnvisionTab = (value: string | null | undefined): EnvisionTab => envisionTabs.find((t) => t.id === value)?.id ?? "aspirations";

/** One place for links to a period's Intentions or Reflections. */
export const growthHref = (view: "intentions" | "reflections", period?: string, date?: string) => `/envision?view=${view}${period ? `&period=${period}` : ""}${date ? `&date=${date}` : ""}`;
