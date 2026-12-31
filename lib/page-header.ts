/** Fixed module identity. Daily Edit and Insights keep their separate editorial rotation. */
export const pageMantras = {
  Planner: 'THE ART OF GETTING SH!T DONE',
  Rituals: 'ON REPEAT, BY DESIGN',
  'Life Atlas': 'THE ART OF BECOMING',
  Intentions: 'SET THE TONE. MAKE IT YOURS.',
  Reflections: 'LOOK BACK. GROW FORWARD.',
  'Your Year in Motion': 'EVERYTHING YOU MEANT, MADE AND REMEMBERED',
  'Your Year in Review': 'EVERYTHING YOU MEANT, MADE AND REMEMBERED',
  Wellness: "Take care of yourself. You've got places to be.",
  Mood: 'FEEL IT. NAME IT. TRACK IT.',
  Money: "REASONS WHY I'M NOT A MILLIONAIRE",
  Notes: 'GET IT OUT OF YOUR HEAD',
  Mindspace: 'GET IT OUT OF YOUR HEAD',
  'Sticky Notes': 'GET IT OUT OF YOUR HEAD',
  Whimsy: 'A LITTLE MAGIC NEVER HURT',
  Journal: 'THINK OUT LOUD',
} as const;

export function pageMantra(title: string): string | undefined {
  return Object.hasOwn(pageMantras, title) ? pageMantras[title as keyof typeof pageMantras] : undefined;
}
