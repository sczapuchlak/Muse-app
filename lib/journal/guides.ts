import type {Guide,GuideQuestion} from './model';
const newId=()=>crypto.randomUUID();
const q=(text:string,optional=false):GuideQuestion=>({id:newId(),text,optional});
/** Starting points the person can copy and change. None is built in or required. */
export const GUIDE_EXAMPLES: { key: string; make: () => Partial<Guide> }[] = [
  { key: "Tarot Reflection", make: () => ({ name: "Tarot Reflection", icon: "🔮", description: "For a reading.", questions: [q("What cards did you draw?"), q("Were any cards reversed?", true), q("What stood out in the reading?"), q("How does this connect to your life right now?"), q("What would you like to remember from this reading?", true)] }) },
  { key: "Travel Memories", make: () => ({ name: "Travel Memories", icon: "🧳", questions: [q("Where did you go?"), q("What did you experience?"), q("What surprised you?", true), q("What was your favorite moment?"), q("What do you want to remember?", true)] }) },
  { key: "Gratitude", make: () => ({ name: "Gratitude", icon: "🌱", mode: "all", questions: [q("What are you grateful for today?"), q("What made you smile?", true), q("Who or what supported you?", true), q("What do you want to carry forward?", true)] }) },
  { key: "Spanish Practice", make: () => ({ name: "Spanish Practice", icon: "💬", companion: true, intro: "Reply in Spanish. Only if I ask, point out one or two mistakes gently.", questions: [q("¿Qué hiciste hoy?"), q("¿Qué fue lo mejor de tu día?"), q("¿Qué te gustaría hacer mañana?", true)] }) },
];
export const blankGuide = (): Guide => ({ id: newId(), name: "", description: "", icon: "", intro: "", mode: "steps", companion: false, questions: [q("")], version: 1, archivedAt: null, revision: 1, createdAt: "" });
