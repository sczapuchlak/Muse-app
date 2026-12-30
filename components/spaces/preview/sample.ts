/**
 * Spaces 2.0 · Phase 0 design preview: representative SAMPLE data only (no account data, nothing saved).
 * Shapes match lib/lists/blocks.ts so the real Spaces components render it exactly as they would a saved card.
 */
import type { JSONContent } from "@tiptap/react";
import type { CardData, CardField, CardFieldType, CardPreset } from "@/lib/lists/blocks";

const f = (id: string, label: string, type: CardFieldType, value: string, extra: Partial<CardField> = {}): CardField => ({ id, label, type, value, ...extra });
const card = (preset: CardPreset, title: string, fields: CardField[], extra: Partial<CardData> = {}): CardData => ({ preset, title, fields, ...extra });

export const flight = card("flight", "Lisbon, here we come", [
  f("from", "From", "text", "LAX"), f("fromPlace", "From city", "text", "Los Angeles"), f("to", "To", "text", "LIS"), f("toPlace", "To city", "text", "Lisbon"),
  f("date", "Date", "date", "2027-05-14"), f("departs", "Departs", "time", "16:05"), f("arrives", "Arrives", "time", "12:40"),
  f("carrier", "Airline & flight", "text", "TAP TP 236"), f("confirmation", "Confirmation", "text", "QX7P2M"), f("seat", "Seat", "text", "23A"), f("cost", "Cost", "money", "842"),
], { aside: "date" });
export const stay = card("stay", "Casa do Largo", [
  f("address", "Address", "text", "Largo do Chafariz de Dentro 4, Lisbon"), f("checkin", "Check-in", "date", "2027-05-15"), f("checkout", "Check-out", "date", "2027-05-19"),
  f("confirmation", "Confirmation", "text", "HB-55120"), f("cost", "Cost", "money", "690"), f("notes", "Notes", "longtext", "Rooftop breakfast from 8. Ask for the room with the tiled balcony."),
]);
export const tram = card("reservation", "Tram 28 + Alfama walk", [f("date", "Date", "date", "2027-05-15"), f("time", "Time", "time", "10:00"), f("address", "Where", "text", "Martim Moniz")], { aside: "time", display: "row" });
export const pena = card("reservation", "Pena Palace tickets", [f("date", "Date", "date", "2027-05-17"), f("time", "Time", "time", "09:30"), f("address", "Where", "text", "Sintra"), f("cost", "Cost", "money", "40")], { aside: "time", display: "row" });
export const fado = card("reservation", "Dinner + fado", [f("date", "Date", "date", "2027-05-15"), f("time", "Time", "time", "20:30"), f("address", "Where", "text", "Tasca do Chico")], { aside: "time", display: "row" });
export const port = card("place", "Livraria Lello", [f("about", "About", "longtext", "The staircase. Go right at opening."), f("when", "When", "date", "2027-05-18")], { display: "row", aside: "when" });
export const train = card("transit", "Lisbon → Porto", [f("from", "From", "text", "Lisbon"), f("to", "To", "text", "Porto"), f("date", "Date", "date", "2027-05-18"), f("departs", "Departs", "time", "08:39"), f("arrives", "Arrives", "time", "11:28")], { display: "row", aside: "departs" });

/** The builder sample: a "custom card" showing every view of one record. */
export const builderCard = card("info", "Cooking class in Alfama", [
  f("when", "When", "date", "2027-05-16"), f("time", "Time", "time", "17:00"), f("where", "Where", "text", "Rua de São Miguel 12"),
  f("host", "Host", "text", "Ana & Rui"), f("status", "Status", "choice", "Booked", { options: ["Idea", "Booked", "Done"] }), f("cost", "Cost", "money", "95"),
  f("notes", "Notes", "longtext", "Bring an appetite. Pastéis de nata at the end — we make our own."),
], { icon: "utensils", aside: "when", preview: ["where", "time", "status"], template: { id: "my-activity", name: "Activity" } });

/** Coven sample (structure of the real Experience; placeholder words, not the original text). */
export const guidingWord = card("info", "Becoming", [
  f("definition", "Definition", "longtext", "The process of coming into being; growth toward who you are meant to be."),
  f("why", "Why this word", "longtext", "A placeholder for why the word was chosen."), f("feel", "How it feels", "text", "Steady, open, unhurried"),
], { icon: "quill", look: { preset: "editorial", title: "editorial" }, template: { id: "starter-guiding-word", name: "Guiding word" } });
export const symbol = card("info", "The Open Door", [
  f("meaning", "Meaning", "longtext", "A placeholder meaning for the symbol drawn that night."), f("method", "How it was made", "text", "Drawn in silver ink"), f("created", "Made on", "date", "2026-11-13"),
], { icon: "gem", look: { preset: "callout" }, template: { id: "starter-symbol", name: "Symbol" } });
export const materials = ["Bay leaf", "Rose quartz", "White candle", "Cinnamon", "Moon water", "Lavender", "Paper & pen", "Black salt"].map((name, i) =>
  card("info", name, [f("category", "Category", "text", ["Herb", "Crystal", "Candle", "Spice", "Water", "Herb", "Tool", "Mineral"][i]), f("meaning", "Meaning", "text", ["Wishes", "Love", "Clarity", "Abundance", "Renewal", "Calm", "Intention", "Protection"][i])],
    { icon: ["leaf", "gem", "sparkle", "receipt", "sparkle", "leaf", "quill", "gem"][i], display: "row", aside: "category", template: { id: "starter-object", name: "Meaningful object" } }));

const t = (text: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text, ...(marks ? { marks } : {}) });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const h = (level: number, text: string): JSONContent => ({ type: "heading", attrs: { level }, content: [t(text)] });
const row = (cells: string[], header = false): JSONContent => ({ type: "tableRow", content: cells.map((c) => ({ type: header ? "tableHeader" : "tableCell", content: [p(t(c))] })) });

export const richDoc: JSONContent = { type: "doc", content: [
  h(3, "The plan"), p(t("Warm whites, "), t("one statement wall", [{ type: "bold" }]), t(", and everything off the floor before the sofa arrives.")),
  { type: "bulletList", content: ["Rug first, then lighting", "Keep the reading corner"].map((x) => ({ type: "listItem", content: [p(t(x))] })) },
  { type: "blockquote", content: [p(t("A room that feels like a deep breath."))] },
]};
export const tableDoc: JSONContent = { type: "doc", content: [{ type: "table", content: [
  row(["Item", "Size", "Where", "Price"], true), row(["Sofa", "84 × 36 in", "Article", "$1,299"]), row(["Rug", "8 × 10 ft", "Ruggable", "$399"]), row(["Floor lamp", "62 in", "West Elm", "$219"]),
]}]};
export const covenNote: JSONContent = { type: "doc", content: [
  h(3, "The evening"), p(t("Placeholder for the night’s notes, kept with their headings, lists and emphasis exactly as written.")),
  { type: "bulletList", content: ["Opened with the circle", "Lit the white candle", "Each wrote what to release"].map((x) => ({ type: "listItem", content: [p(t(x))] })) },
]};
export const intentionsDoc: JSONContent = { type: "doc", content: [{ type: "orderedList", content: ["Placeholder intention one", "Placeholder intention two", "Placeholder intention three"].map((x) => ({ type: "listItem", content: [p(t(x))] })) }] };

/** The starter-card catalogue (D4a). `b1` = batch 1 (≈30, arrives first); the rest follow during Staging testing. */
export type StarterPreset = { name: string; icon: string; tone: number; detail: string; cat: string; b1?: boolean; existing?: boolean };
export const categories = ["Travel", "Home & Life", "Personal Growth", "Planning", "Creative", "Money", "People & Gatherings", "Essentials"] as const;
const P = (cat: string, list: [string, string, number, string, (0 | 1 | 2)?][]): StarterPreset[] => list.map(([name, icon, tone, detail, b]) => ({ name, icon, tone, detail, cat, b1: b !== undefined, existing: b === 2 }));
export const catalogue: StarterPreset[] = [
  ...P("Travel", [["Flight", "plane", 2, "Route, times, airline, confirmation", 2], ["Transportation", "compass", 5, "Any ride from A to B", 2], ["Accommodation", "key", 4, "Hotel, rental, a friend’s sofa", 2], ["Reservation", "calendar", 3, "Tables, tickets, tours", 2],
    ["Activity", "sparkle", 6, "Time, place and what to bring", 1], ["Place to visit", "map-pin", 1, "Somewhere to see, eat or wander", 2], ["Restaurant", "utensils", 7, "Cuisine, booking, must-order"], ["Car rental", "compass", 8, "Pick-up, drop-off, confirmation"], ["Day plan", "calendar", 2, "One day, hour by hour", 1], ["Travel document", "briefcase", 5, "Passport, visa, insurance"]]),
  ...P("Home & Life", [["Room", "home", 4, "Size, mood, to-dos", 1], ["Measurement", "columns", 7, "Room, wall or furniture sizes", 2], ["Shopping item", "shopping", 6, "Price, store, status", 2], ["Paint & materials", "palette", 3, "Colour, finish, quantity"], ["Contractor or service", "briefcase", 2, "Contact, quote, dates", 1], ["Appliance & warranty", "receipt", 8, "Model, bought, warranty"], ["Plant care", "leaf", 1, "Light, water, last fed"], ["Recipe", "utensils", 7, "Ingredients, steps, time", 1]]),
  ...P("Personal Growth", [["Guiding word", "quill", 5, "A word, its meaning and why", 1], ["Value", "heart", 2, "What it means to live it", 1], ["Affirmation", "sparkle", 6, "Words to return to"], ["Habit to try", "checklist", 1, "Cue, routine, reward"], ["Lesson learned", "leaf", 4, "What happened, what I’ll keep", 1], ["Book insight", "quill", 3, "Quote, page, takeaway"], ["Quote", "quill", 8, "Words and who said them"]]),
  ...P("Planning", [["Milestone", "sparkle", 3, "Date, status, what done looks like", 1], ["Goal", "heart", 1, "Why, by when, progress", 1], ["Decision", "columns", 5, "Options, choice, reasons"], ["Deadline", "calendar", 2, "Due date and what’s due", 1], ["Event", "calendar", 6, "When, where, who"], ["Checklist card", "checklist", 4, "A short list inside a card"], ["Pros & cons", "columns", 7, "Two sides, side by side"]]),
  ...P("Creative", [["Inspiration", "camera", 6, "Image, source, why it works", 1], ["Idea", "sparkle", 2, "A spark worth keeping", 1], ["Draft or piece", "quill", 5, "Status, version, notes"], ["Mood & palette", "palette", 3, "Colours, textures, feelings"], ["Reference link", "info", 8, "A link with a note"], ["Collection item", "gem", 4, "Found where, worth what"]]),
  ...P("Money", [["Budget line", "wallet", 1, "Planned vs actual", 1], ["Expense", "receipt", 2, "Amount, date, paid by", 1], ["Quote or estimate", "receipt", 5, "From whom, how much, valid until"], ["Subscription", "wallet", 7, "Price, renews, cancel by"], ["Savings goal", "gem", 4, "Target, saved so far"]]),
  ...P("People & Gatherings", [["Person", "heart", 2, "Name, how you know them, notes", 1], ["Gift idea", "gift", 1, "For whom, price, status", 2], ["Guest", "heart", 6, "RSVP, dietary, plus-one"], ["Gathering", "sparkle", 3, "Date, theme, who came", 1], ["Symbol", "gem", 5, "Image and its meaning", 1], ["Meaningful object", "gem", 8, "What it is and what it holds", 1], ["Ceremony step", "sparkle", 7, "Order, words, materials"]]),
  ...P("Essentials", [["Note card", "quill", 4, "Just words", 1], ["Key details", "info", 8, "Your own fields and layout", 2], ["Contact", "heart", 3, "Phone, email, address"], ["Link card", "info", 5, "Any link, with a preview"], ["Memory", "camera", 6, "Photo, date, the story", 1], ["Wi-Fi & codes", "key", 2, "Network, door, alarm (sensitive)"]]),
];
