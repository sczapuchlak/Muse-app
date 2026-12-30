import { newCard, type CardData, type CardDisplay, type CardField, type CardFieldType, type CardLook, type CardPart, type CardPreset, type FieldRole } from "./blocks";

/**
 * The starter-card library (Spaces 2.0, D4a). Every starter is a configuration of the one universal card: a name, an
 * icon, starting fields (with roles, privacy and options), optional body parts, a display and a look. Nothing here is a
 * separate card type: inserting one makes an ordinary card, and the kicker shows the starter's name. The travel and
 * home starters that match an original preset keep that preset (and its special layout: route, stay, measure…).
 */
export const starterCategories = ["Travel", "Home & Life", "Personal Growth", "Planning", "Creative", "Money", "People & Gatherings", "Essentials"] as const;
export type StarterCategory = (typeof starterCategories)[number];
/** A part without its id (each insert gets fresh ids). */
export type PartSeed = CardPart extends infer P ? P extends CardPart ? Omit<P, "id"> : never : never;
export type Starter = {
  id: string; name: string; cat: StarterCategory; icon: string; tone: number; detail: string;
  /** Extra words people might search for. */
  words?: string;
  base?: CardPreset; fields?: string; parts?: PartSeed[]; display?: CardDisplay; aside?: string; look?: CardLook; preview?: string[];
};

/**
 * Field shorthand, comma separated: `Label:type@role!=Option|Option`. `!` marks a field Private (kept off shared links).
 * Types: text longtext date time number money url choice checkbox rating tags location phone email.
 */
const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "field";
export function parseFields(spec: string): CardField[] {
  const seen = new Set<string>();
  return spec.split(",").map((raw) => raw.trim()).filter(Boolean).map((raw) => {
    const [head, opts] = raw.split("=");
    const sensitive = head.includes("!"), [labelType, role] = head.replace("!", "").split("@");
    const [label, type = "text"] = labelType.split(":");
    let id = slug(label); while (seen.has(id)) id += "-2"; seen.add(id);
    return { id, label: label.trim(), type: type.trim() as CardFieldType, value: "", ...(role ? { role: role.trim() as FieldRole } : {}), ...(sensitive ? { sensitive: true } : {}),
      ...(opts ? { options: opts.split("|").map((o) => o.trim()).filter(Boolean) } : type === "tags" ? { options: [] } : {}) };
  });
}
const table = (title: string, cols: string[], rows = 2): PartSeed => ({ kind: "table", title, columns: cols.map((label, i) => ({ id: `c${i + 1}`, label })), rows: Array.from({ length: rows }, (_, i) => ({ id: `r${i + 1}`, cells: {} })) });
const checks = (title: string, items: string[] = []): PartSeed => ({ kind: "checklist", title, items: items.map((text, i) => ({ id: `i${i + 1}`, text, done: false })) });
const writing = (title: string): PartSeed => ({ kind: "text", title });
const photos = (title = "Photos"): PartSeed => ({ kind: "gallery", title, images: [] });
const editorial: CardLook = { preset: "editorial", title: "editorial" };
const callout: CardLook = { preset: "callout" };

export const starters: Starter[] = [
  // ── Travel ──
  { id: "flight", name: "Flight", cat: "Travel", icon: "plane", tone: 2, detail: "Route, times, airline, confirmation", base: "flight", words: "plane airport" },
  { id: "transit", name: "Transportation", cat: "Travel", icon: "compass", tone: 5, detail: "Train, bus, ferry, any ride", base: "transit", words: "train bus ferry" },
  { id: "stay", name: "Accommodation", cat: "Travel", icon: "key", tone: 4, detail: "Hotel, rental, a friend’s sofa", base: "stay", words: "hotel airbnb lodging" },
  { id: "reservation", name: "Reservation", cat: "Travel", icon: "calendar", tone: 3, detail: "Tables, tickets, tours", base: "reservation", words: "booking ticket" },
  { id: "place", name: "Place to visit", cat: "Travel", icon: "map-pin", tone: 1, detail: "Somewhere to see, eat or wander", base: "place", words: "sight attraction" },
  { id: "activity", name: "Activity", cat: "Travel", icon: "sparkle", tone: 6, detail: "Time, place and what to bring", fields: "Date:date@date, Time:time@time, Where:location@location, Cost:money@cost, Bring:longtext", aside: "time", words: "tour excursion" },
  { id: "restaurant", name: "Restaurant", cat: "Travel", icon: "utensils", tone: 7, detail: "Cuisine, booking, must-order", fields: "Cuisine:text, Where:location@location, Booked for:date@date, Time:time@time, Must-order:longtext, Price:choice=$|$$|$$$|$$$$, Rating:rating", aside: "booked-for", words: "food dinner eat" },
  { id: "car-rental", name: "Car rental", cat: "Travel", icon: "compass", tone: 8, detail: "Pick-up, drop-off, confirmation", fields: "Company:text, Pick-up:date@date, Pick-up place:location@location, Drop-off:date@end, Confirmation!:text, Cost:money@cost", aside: "pick-up", words: "car hire" },
  { id: "day-plan", name: "Day plan", cat: "Travel", icon: "calendar", tone: 3, detail: "One day, hour by hour", fields: "Date:date@date, Area:text, Notes:longtext", parts: [table("Schedule", ["Time", "What", "Where"], 4)], words: "itinerary schedule" },
  { id: "packing", name: "Packing list", cat: "Travel", icon: "checklist", tone: 2, detail: "Everything to bring", fields: "Bag:choice=Carry-on|Checked|Backpack", parts: [checks("Clothes"), checks("Toiletries"), checks("Documents", ["Passport", "Tickets", "Insurance"])], words: "pack luggage" },
  { id: "travel-docs", name: "Travel documents", cat: "Travel", icon: "info", tone: 4, detail: "Passport, visas, insurance numbers", fields: "Passport number!:text, Expires:date, Visa!:text, Insurance!:text, Emergency contact!:phone", words: "passport visa" },
  // ── Home & Life ──
  { id: "room", name: "Room", cat: "Home & Life", icon: "home", tone: 4, detail: "Size, mood, to-dos", fields: "Size:text, Mood:tags, Budget:money@cost, Status:choice@status=Dreaming|Planning|In progress|Done", parts: [checks("To do")], words: "bedroom living kitchen" },
  { id: "measurement", name: "Measurement", cat: "Home & Life", icon: "columns", tone: 7, detail: "Room, wall or furniture sizes", base: "measurement", words: "size dimensions" },
  { id: "shopping", name: "Shopping item", cat: "Home & Life", icon: "shopping", tone: 6, detail: "Price, store, status", base: "shopping", words: "buy product" },
  { id: "paint", name: "Paint & materials", cat: "Home & Life", icon: "palette", tone: 3, detail: "Colour, finish, quantity", fields: "Brand:text, Colour code:text, Finish:choice=Matte|Eggshell|Satin|Gloss, Quantity:text, Room:text, Price:money@cost", words: "paint swatch" },
  { id: "contractor", name: "Contractor or quote", cat: "Home & Life", icon: "briefcase", tone: 5, detail: "Who, how much, when", fields: "Company:text, Contact:phone, Email:email, Quote:money@cost, Start:date@date, Status:choice@status=Asked|Quoted|Hired|Done", words: "builder plumber electrician" },
  { id: "plant", name: "Plant care", cat: "Home & Life", icon: "leaf", tone: 1, detail: "Light, water, last watered", fields: "Light:choice=Low|Medium|Bright|Direct, Water every:text, Last watered:date@date, Notes:longtext", words: "garden water" },
  { id: "recipe", name: "Recipe", cat: "Home & Life", icon: "utensils", tone: 7, detail: "Ingredients and method", fields: "Serves:number, Time:text, Source:url, Rating:rating", parts: [checks("Ingredients"), writing("Method")], words: "cook meal" },
  { id: "pet", name: "Pet profile", cat: "Home & Life", icon: "heart", tone: 2, detail: "Vet, food, routines", fields: "Breed:text, Birthday:date, Vet:phone, Food:text, Microchip!:text, Notes:longtext", words: "cat dog vet" },
  { id: "maintenance", name: "Maintenance", cat: "Home & Life", icon: "key", tone: 8, detail: "What, how often, last done", fields: "Every:text, Last done:date@date, Next due:date@end, Cost:money@cost, Notes:longtext", words: "repair service" },
  // ── Personal Growth ──
  { id: "guiding-word", name: "Guiding word", cat: "Personal Growth", icon: "quill", tone: 5, detail: "A word, its meaning and why", fields: "Meaning:longtext, Why now:longtext, Year:text", look: editorial, words: "word of the year" },
  { id: "intention", name: "Intention", cat: "Personal Growth", icon: "sparkle", tone: 6, detail: "What you’re calling in, and how", fields: "For:choice=This week|This month|This season|This year, How I’ll honour it:longtext, Feels like:tags, Status:choice@status=Setting|Living it|Released", look: callout, words: "manifest" },
  { id: "value", name: "Core value", cat: "Personal Growth", icon: "heart", tone: 2, detail: "What it means to live it", fields: "What it means:longtext, Living it looks like:longtext, Not this:longtext", words: "values" },
  { id: "affirmation", name: "Affirmation", cat: "Personal Growth", icon: "sparkle", tone: 6, detail: "Words to return to", fields: "When I need it:text", look: editorial, words: "mantra" },
  { id: "habit", name: "Habit experiment", cat: "Personal Growth", icon: "checklist", tone: 1, detail: "Cue, routine, reward, what you learn", fields: "Cue:text, Routine:text, Reward:text, Start:date@date, Length:text, Status:choice@status=Planned|Trying|Kept|Let go", parts: [table("Log", ["Day", "Did it?", "Note"], 3)], words: "habits routine" },
  { id: "discovery", name: "Self-discovery", cat: "Personal Growth", icon: "gem", tone: 3, detail: "Something you learned about yourself", fields: "Noticed on:date@date, Where it showed up:text, What it tells me:longtext, Tags:tags", words: "insight self-knowledge" },
  { id: "strength", name: "Strength", cat: "Personal Growth", icon: "gem", tone: 4, detail: "A strength and where it shines", fields: "Where it shines:longtext, Overused it looks like:longtext, Rating:rating", words: "skill talent" },
  { id: "lesson", name: "Lesson learned", cat: "Personal Growth", icon: "quill", tone: 8, detail: "What happened, what you’ll keep", fields: "When:date@date, What happened:longtext, What I’ll keep:longtext", words: "learning" },
  { id: "chapter", name: "Life chapter", cat: "Personal Growth", icon: "camera", tone: 5, detail: "A season of life: dates, themes, people", fields: "From:date@date, To:date@end, Themes:tags, Soundtrack:text", parts: [writing("The story"), photos()], look: editorial, words: "era season memoir" },
  { id: "gratitude", name: "Gratitude", cat: "Personal Growth", icon: "heart", tone: 1, detail: "Three good things", fields: "Date:date@date", parts: [checks("Grateful for")], words: "thankful" },
  { id: "reflection", name: "Reflection", cat: "Personal Growth", icon: "quill", tone: 6, detail: "A prompt and your answer", fields: "Date:date@date, Prompt:text, Mood:choice=Light|Steady|Tender|Heavy", parts: [writing("My answer")], words: "journal prompt review" },
  { id: "boundary", name: "Boundary", cat: "Personal Growth", icon: "key", tone: 2, detail: "The line, why, how you’ll hold it", fields: "The boundary:longtext, Why it matters:longtext, If it’s crossed:longtext", words: "limits" },
  { id: "fear", name: "Fear to face", cat: "Personal Growth", icon: "sparkle", tone: 7, detail: "The fear, the small brave step", fields: "The fear:longtext, Smallest brave step:text, By:date@date, Status:choice@status=Noticed|Stepping|Faced", words: "courage brave" },
  { id: "inspiration-person", name: "Someone I admire", cat: "Personal Growth", icon: "heart", tone: 3, detail: "Who, and what you want to borrow", fields: "Who:text, What I admire:longtext, What I’ll try:text", words: "role model mentor" },
  { id: "ritual", name: "Ritual", cat: "Personal Growth", icon: "leaf", tone: 5, detail: "When, what you need, the steps", fields: "When:text, Moon phase:choice=New|Waxing|Full|Waning|Any", parts: [checks("You’ll need"), writing("Steps")], words: "ceremony practice moon" },
  { id: "symbol", name: "Symbol", cat: "Personal Growth", icon: "gem", tone: 4, detail: "A symbol and what it holds", fields: "Meaning:longtext, Where I saw it:text", look: callout, words: "sigil sign" },
  { id: "object", name: "Meaningful object", cat: "Personal Growth", icon: "gem", tone: 6, detail: "Crystal, herb, keepsake: what it means", fields: "Category:choice=Crystal|Herb|Candle|Spice|Tool|Keepsake|Other, Meaning:text", display: "row", aside: "category", words: "crystal herb material" },
  // ── Planning ──
  { id: "goal", name: "Goal", cat: "Planning", icon: "heart", tone: 1, detail: "Why, by when, progress", fields: "Why it matters:longtext, By:date@date, Status:choice@status=Not started|In progress|Done, Progress:rating", parts: [checks("Steps")], words: "aspiration target" },
  { id: "milestone", name: "Milestone", cat: "Planning", icon: "sparkle", tone: 3, detail: "Date, status, what done looks like", fields: "Due:date@date, Status:choice@status=Upcoming|In progress|Reached, Done looks like:longtext", aside: "due", words: "phase checkpoint" },
  { id: "task", name: "Task", cat: "Planning", icon: "checklist", tone: 2, detail: "To do, owner, due, status", fields: "Due:date@date, Owner:text@person, Priority:choice=Low|Medium|High, Status:choice@status=To do|Doing|Done", display: "row", aside: "due", words: "todo action" },
  { id: "deadline", name: "Deadline", cat: "Planning", icon: "calendar", tone: 2, detail: "Due date and what’s due", fields: "Due:date@date, Time:time@time, What’s due:longtext", aside: "due", words: "due" },
  { id: "weekly-plan", name: "Weekly plan", cat: "Planning", icon: "calendar", tone: 4, detail: "Focus, big three, each day", fields: "Week of:date@date, Focus:text", parts: [checks("Big three"), table("The week", ["Day", "Plan", "Done?"], 7)], words: "week planner" },
  { id: "monthly-plan", name: "Monthly plan", cat: "Planning", icon: "calendar", tone: 5, detail: "Theme, goals, key dates", fields: "Month:date@date, Theme:text, Word:text", parts: [checks("Goals"), table("Key dates", ["Date", "What"], 3)], words: "month planner" },
  { id: "quarter", name: "Quarter plan", cat: "Planning", icon: "columns", tone: 6, detail: "Three months, three priorities", fields: "Starts:date@date, Ends:date@end", parts: [checks("Priorities"), writing("What success looks like")], words: "quarterly 90 days" },
  { id: "decision", name: "Decision", cat: "Planning", icon: "columns", tone: 5, detail: "Options, choice, reasons", fields: "Decide by:date@date, Chosen:text, Status:choice@status=Open|Decided", parts: [table("Options", ["Option", "Pros", "Cons"], 2), writing("Why I chose")], words: "choose pros cons" },
  { id: "compare", name: "Side by side", cat: "Planning", icon: "columns", tone: 3, detail: "Two lists to compare — rename both", parts: [table("Compare", ["Pros", "Cons"], 5)], words: "pros cons in out ins outs versus vs compare two lists this that keep let go" },
  { id: "project", name: "Project", cat: "Planning", icon: "briefcase", tone: 7, detail: "Goal, dates, status, next step", fields: "Goal:longtext, Start:date@date, Finish:date@end, Status:choice@status=Idea|Planning|Doing|Done, Next step:text", words: "plan" },
  { id: "event-plan", name: "Event plan", cat: "Planning", icon: "gift", tone: 1, detail: "Date, venue, budget, to-dos", fields: "Date:date@date, Time:time@time, Venue:location@location, Budget:money@cost, Guests:number", parts: [checks("To do")], words: "party wedding birthday" },
  { id: "routine", name: "Routine", cat: "Planning", icon: "checklist", tone: 3, detail: "Steps in order, when to do them", fields: "When:choice=Morning|Evening|Weekly|Monthly, Takes:text", parts: [checks("Steps")], words: "morning evening" },
  { id: "review", name: "Review", cat: "Planning", icon: "quill", tone: 8, detail: "What went well, what’s next", fields: "Period:text, Date:date@date, Rating:rating", parts: [writing("Went well"), writing("Could be better"), checks("Next")], words: "retro weekly monthly" },
  { id: "idea-backlog", name: "Someday idea", cat: "Planning", icon: "sparkle", tone: 2, detail: "Not now, not never", fields: "Effort:choice=Tiny|Small|Medium|Big, Excitement:rating, Status:choice@status=Someday|Maybe soon|Doing", display: "row", words: "backlog later" },
  { id: "appointment", name: "Appointment", cat: "Planning", icon: "calendar", tone: 3, detail: "Who, when, where, bring", fields: "With:text@person, Date:date@date, Time:time@time, Where:location@location, Bring:text", aside: "time", words: "doctor meeting" },
  // ── Creative ──
  { id: "inspiration", name: "Inspiration", cat: "Creative", icon: "camera", tone: 6, detail: "Image, source, why it works", fields: "Source:url, Why it works:longtext, Tags:tags", parts: [photos("Images")], words: "moodboard reference" },
  { id: "idea", name: "Idea", cat: "Creative", icon: "sparkle", tone: 2, detail: "A spark worth keeping", fields: "Spark:longtext, Tags:tags, Excitement:rating", words: "brainstorm" },
  { id: "draft", name: "Draft or piece", cat: "Creative", icon: "quill", tone: 5, detail: "Status, version, notes", fields: "Status:choice@status=Idea|Drafting|Editing|Done, Version:text, Due:date@date, Link:url", parts: [writing("Notes")], words: "writing essay" },
  { id: "palette", name: "Mood & palette", cat: "Creative", icon: "palette", tone: 3, detail: "Colours, textures, feelings", fields: "Colours:tags, Textures:tags, Feels like:text", parts: [photos("References")], words: "colour scheme" },
  { id: "shot", name: "Shot list item", cat: "Creative", icon: "camera", tone: 4, detail: "Scene, angle, status", fields: "Scene:text, Angle:text, Location:location@location, Status:choice@status=Planned|Shot|Edited", display: "row", words: "photo video film" },
  { id: "song", name: "Song or playlist", cat: "Creative", icon: "music", tone: 7, detail: "Artist, link, why it fits", fields: "Artist:text, Link:url, Why it fits:text", display: "row", words: "music playlist" },
  { id: "media", name: "Book, film or show", cat: "Creative", icon: "film", tone: 8, detail: "Status, rating, takeaways", fields: "By:text, Kind:choice=Book|Film|Show|Podcast, Status:choice@status=Want|Started|Finished, Rating:rating, Takeaways:longtext", words: "movie series read watch" },
  // ── Money ──
  { id: "budget-line", name: "Budget line", cat: "Money", icon: "wallet", tone: 1, detail: "Planned vs actual", fields: "Planned:money@cost, Actual:money, Category:text, Status:choice@status=Planned|Paid", display: "row", aside: "planned", words: "budget" },
  { id: "expense", name: "Expense", cat: "Money", icon: "receipt", tone: 2, detail: "Amount, date, paid by", fields: "Amount:money@cost, Date:date@date, Paid by:text@person, Category:text, Split:checkbox", display: "row", aside: "amount", words: "cost spend" },
  { id: "quote", name: "Quote or estimate", cat: "Money", icon: "receipt", tone: 5, detail: "From whom, how much, valid until", fields: "From:text, Amount:money@cost, Valid until:date@date, Status:choice@status=Asked|Received|Accepted|Declined", words: "estimate bid" },
  { id: "subscription", name: "Subscription", cat: "Money", icon: "wallet", tone: 7, detail: "Price, renews, cancel by", fields: "Price:money@cost, Every:choice=Month|Year|Week, Renews:date@date, Login:email, Status:choice@status=Keep|Review|Cancel", display: "row", aside: "renews", words: "membership" },
  { id: "savings", name: "Savings goal", cat: "Money", icon: "wallet", tone: 4, detail: "Target, saved so far, by when", fields: "Target:money@cost, Saved:money, By:date@date, Why:longtext", words: "save fund" },
  { id: "wishlist", name: "Wish list item", cat: "Money", icon: "gift", tone: 6, detail: "Price, link, how much you want it", fields: "Price:money@cost, Link:url, Want it:rating, Status:choice@status=Wanting|Saving|Bought", words: "want buy" },
  // ── People & Gatherings ──
  { id: "person", name: "Person", cat: "People & Gatherings", icon: "heart", tone: 2, detail: "How you know them, what matters", fields: "How we know each other:text, Birthday:date, Phone:phone, Email:email, Remember:longtext", words: "friend contact" },
  { id: "gift", name: "Gift idea", cat: "People & Gatherings", icon: "gift", tone: 1, detail: "For whom, price, status", base: "gift", words: "present" },
  { id: "guest", name: "Guest", cat: "People & Gatherings", icon: "heart", tone: 6, detail: "RSVP, dietary, plus-one", fields: "RSVP:choice@status=Invited|Yes|No|Maybe, Dietary:text, Plus-one:checkbox, Phone:phone", display: "row", aside: "rsvp", words: "invite rsvp" },
  { id: "gathering", name: "Gathering", cat: "People & Gatherings", icon: "sparkle", tone: 3, detail: "Date, theme, who came", fields: "Date:date@date, Where:location@location, Theme:text, Who came:tags", parts: [writing("What we did"), photos()], words: "meeting coven circle party" },
  { id: "potluck", name: "Bring list", cat: "People & Gatherings", icon: "utensils", tone: 7, detail: "Who’s bringing what", parts: [table("Bringing", ["Who", "What", "Got it?"], 4)], words: "potluck food" },
  { id: "celebration", name: "Celebration", cat: "People & Gatherings", icon: "gift", tone: 5, detail: "Whose, when, ideas", fields: "For:text@person, Date:date@date, Budget:money@cost", parts: [checks("Ideas")], words: "birthday anniversary" },
  // ── Essentials ──
  { id: "custom", name: "Custom card", cat: "Essentials", icon: "info", tone: 8, detail: "Your own fields and layout", base: "info", words: "blank" },
  { id: "note-card", name: "Note card", cat: "Essentials", icon: "quill", tone: 4, detail: "Just words", parts: [writing("")], words: "text note" },
  { id: "contact", name: "Contact", cat: "Essentials", icon: "heart", tone: 3, detail: "Phone, email, address", fields: "Phone:phone, Email:email, Address:location@location, Notes:longtext", words: "phone address" },
  { id: "link-card", name: "Link card", cat: "Essentials", icon: "info", tone: 5, detail: "A link with notes", fields: "Link:url, Why I saved it:longtext, Tags:tags", words: "bookmark url" },
  { id: "memory", name: "Memory", cat: "Essentials", icon: "camera", tone: 6, detail: "Photos, date, the story", fields: "Date:date@date, Where:location@location, With:tags", parts: [photos(), writing("The story")], words: "moment" },
  { id: "codes", name: "Codes & logins", cat: "Essentials", icon: "key", tone: 8, detail: "Wi-Fi, door codes, kept private", fields: "Wi-Fi name:text, Wi-Fi password!:text, Door code!:text, Notes!:longtext", words: "wifi password" },
  { id: "checklist-card", name: "Checklist card", cat: "Essentials", icon: "checklist", tone: 2, detail: "A titled list to tick off", parts: [checks("")], words: "list todo" },
  { id: "table-card", name: "Table card", cat: "Essentials", icon: "columns", tone: 7, detail: "A small grid you can type into", parts: [table("", ["Item", "Details", "Notes"], 3)], words: "grid spreadsheet" },
  { id: "rating-card", name: "Review & rating", cat: "Essentials", icon: "sparkle", tone: 1, detail: "Stars, verdict, would again?", fields: "Rating:rating, Verdict:longtext, Again?:checkbox", words: "review" },
];

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 12);

/** A fresh, ordinary card from a starter. */
export function starterCard(s: Starter): CardData {
  const base = newCard(s.base ?? "info");
  const fields = s.fields !== undefined ? parseFields(s.fields) : s.base ? base.fields : [];
  const card: CardData = { ...base, fields, icon: s.icon };
  if (!s.base || s.base === "info") card.template = { id: `starter-${s.id}`, name: s.name };
  if (s.parts?.length) card.parts = s.parts.map((p) => ({ ...structuredClone(p), id: uid() }) as CardPart);
  if (s.display && s.display !== "card") card.display = s.display;
  if (s.aside) card.aside = s.aside;
  if (s.look) card.look = structuredClone(s.look);
  if (s.preview) card.preview = s.preview;
  return card;
}
export function searchStarters(q: string, list = starters) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((s) => { const hay = `${s.name} ${s.detail} ${s.cat} ${s.words ?? ""} ${s.fields ?? ""}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
}
