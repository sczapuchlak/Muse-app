/**
 * The Year Ahead (Dec 30): a yearbook, vision portal and planning headquarters for ANY year. Nothing here is a yearly
 * module: it is ordinary Spaces content (cards, collections, sections, notes) plus live links to Envision. The vision
 * board stays in Vision Boards, aspirations in the Life Atlas and the weekly highlights in Reflections.
 */
import type { CardData, CardField, CardLook, WidgetData } from "./blocks";
import type { Starter, StarterBlock, StarterPage } from "./model";
import type { Paint } from "../planner-customization";

const solid = (color: `#${string}`): Paint => ({ kind: "solid", color });
const blend = (...colors: [`#${string}`, `#${string}`, `#${string}`?]): Paint => ({ kind: "gradient", gradient: { colors, angle: 135 } });
const field = (id: string, label: string, type: CardField["type"], more: Partial<CardField> = {}): CardField => ({ id, label, type, value: "", ...more });
const card = (d: Partial<CardData>): CardData => ({ preset: "info", title: "", fields: [], ...d });
const widget = (data: WidgetData, width: "full" | "half" = "full", rows?: CardData[]): StarterBlock => ({ kind: "block", block: { kind: "widget", data, width }, rows });

/** Thirteen accents, pink through violet and tangerine to moonlit silver. */
const WISH_TONES = ["#ff5fa8", "#f06bd0", "#d66bf0", "#b06bff", "#8f7bff", "#7f9cff", "#9fb4d8", "#c3c8dc", "#e0b6e8", "#ffa3c4", "#ff8f8f", "#ff9f5a", "#ffc06b"] as const;
const wishLook = (color: `#${string}`): CardLook => ({ border: solid(color), placement: "left", iconBg: solid(color) });
const wish = (): CardData => card({ fields: [field("meaning", "What it means", "longtext"), field("reflection", "Looking back", "longtext")] });

const TRIP_STATUS = ["Dreaming", "Planning", "Booked", "Been there"];
const trip = (title = ""): CardData => card({ title, icon: "plane", fields: [
  field("start", "Leaving", "date", { role: "date", width: "half" }), field("end", "Coming home", "date", { role: "end", width: "half" }),
  field("duration", "Duration", "text", { width: "half" }), field("status", "Planning status", "choice", { role: "status", width: "half", options: TRIP_STATUS, value: title ? "Dreaming" : "", colors: { Dreaming: solid("#b06bff"), Planning: solid("#ff9f5a"), Booked: solid("#2fb8a6"), "Been there": solid("#8f98b8") } }),
  field("inspiration", "Inspiration", "url"), field("budget", "Budget", "money", { role: "cost", width: "half" })],
  parts: [
    { id: "places", kind: "checklist", title: "Places I want to visit", width: "half", items: [] }, { id: "ideas", kind: "checklist", title: "Restaurants, activities & ideas", width: "half", items: [] },
    { id: "links", kind: "text", title: "Saved links & inspiration" }, { id: "photos", kind: "gallery", title: "Photos", images: [] }, { id: "notes", kind: "text", title: "Notes & itinerary" }] });

const LIST_STATUS = ["Idea", "Want to do", "Planning", "In progress", "Done", "Maybe later"];
const LIST_COLORS = { Idea: solid("#b06bff"), "Want to do": solid("#ff5fa8"), Planning: solid("#ff9f5a"), "In progress": solid("#4d96ff"), Done: solid("#2fb8a6"), "Maybe later": solid("#8f98b8") };
const dream = (title = ""): CardData => card({ title, fields: [
  field("status", "Status", "choice", { role: "status", options: LIST_STATUS, colors: LIST_COLORS, value: title ? "Idea" : "" }), field("when", "When", "text"), field("notes", "Notes", "longtext"), field("atlas", "Life Atlas", "aspiration")] });

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_ICONS = ["❄️", "💌", "🌱", "🌷", "🌸", "🍓", "☀️", "🌻", "🍎", "🎃", "🍂", "✨"];

function forYear(year: number) {
  const root: StarterBlock[] = [
    widget({ type: "connect", title: `${year} Vision Board`, ref: { kind: "vision-board", year } }, "half"),
    widget({ type: "connect", title: `Life Atlas ${year}`, ref: { kind: "life-atlas", year } }, "half"),
    { kind: "block", block: { kind: "card", width: "half", data: card({ title: "My guiding word", icon: "sparkle", fields: [field("word", "Word", "text"), field("why", "Why this one", "longtext")], look: { preset: "editorial", border: blend("#ff5fa8", "#b06bff", "#ff9f5a"), placement: "full", title: "editorial" } }) } },
    { kind: "note", title: `Dear ${year}`, width: "half" },
    { kind: "block", block: { kind: "card", width: "full", data: card({ title: `What’s in, what’s out`, icon: "sparkle", parts: [{ id: "inout", kind: "compare", columns: [
      { id: "in", label: `${year} IN ✨`, paint: blend("#ff5fa8", "#ff9f5a"), items: [] }, { id: "out", label: `${year} OUT ✌️`, paint: blend("#7a5cff", "#9fb4d8"), items: [] }] }] }) } },
    widget({ type: "collection", collection: "wishes", title: "My 13 Wishes", view: "tiles", numbered: true, noun: "wish", nameLabel: "Wish", row: wish() }, "full", WISH_TONES.map((c) => ({ ...wish(), look: wishLook(c) }))),
    widget({ type: "collection", collection: "trips", title: "The Travel Edit", noun: "trip", nameLabel: "Destination", fields: ["__dates", "__duration", "Planning status", "Inspiration"], row: trip(), page: "page:travel", pageLabel: "See full travel details" }, "full", [trip("Trip 1"), trip("Trip 2"), trip("Trip 3")]),
  ];
  const pages: StarterPage[] = [
    { key: "travel", title: "The Travel Edit", icon: "✈️", description: "Choose a trip to see everything about it.", paint: blend("#ff9f5a", "#ff5fa8"), root: [
      widget({ type: "collection", collection: "trips", title: "Trips", view: "detail", noun: "trip", nameLabel: "Destination", fields: ["__dates", "__duration", "Planning status", "Budget"], row: trip() })] },
    { key: "big-list", title: "The Big List", icon: "🪩", description: "Everything I want to do, try, learn or see. Examples included.", paint: blend("#b06bff", "#ff5fa8"), root: [
      widget({ type: "collection", collection: "big-list", title: "The Big List", noun: "idea", nameLabel: "Item", fields: ["Status", "When", "Notes", "Life Atlas"], row: dream() }, "full",
        ["Learn Spanish", "Learn to twerk", "Clean and organize the apartment", "Try a new hobby", "Visit somewhere new"].map(dream))] },
    { key: "months", title: "Month by Month", icon: "🗓️", description: `${year}, one month at a time.`, paint: blend("#7a5cff", "#c3c8dc"), sections: MONTHS.map((title, i) => ({ title, icon: MONTH_ICONS[i], month: `${year}-${String(i + 1).padStart(2, "0")}`,
      blocks: [{ kind: "checklist", title: "I want to accomplish", items: [] }, { kind: "note", title: "Looking forward to", width: "half" }, { kind: "note", title: "Dates, plans & notes", width: "half" }] })) },
    { key: "highlights", title: "The Highlights", icon: "💫", description: "One win, one memory and one gratitude a week.", paint: blend("#ffc06b", "#f06bd0"), root: [widget({ type: "weekly", title: `${year} highlights`, year })] },
  ];
  return { title: `${year}: The Year Ahead`, description: `My yearbook, vision portal and planning headquarters for ${year}.`, root, pages };
}

export const yearAhead: Starter = {
  id: "year-ahead", title: "The Year Ahead", icon: "⭐", mark: "sparkle", tone: 6, accent: "pop", preset: "project", columns: 2, sectionTiles: false, scene: "year-ahead",
  paint: blend("#ff5fa8", "#8f5bff", "#ff9f5a"), sections: [],
  description: "A vision portal for any year: in & out, 13 wishes, travel, a big list, months and weekly highlights.", forYear,
};
