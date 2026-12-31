/** What the Journal's History and Insights share between the website and the iPhone app. */
const part = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00Z`));

/** "Dec 28 – Jan 3", "Dec 14 – 20": short enough to sit beside the week buttons. The year shows once neither end is in this one. */
export function weekRangeLabel(start: string, end: string, today: string): string {
  const year = today.slice(0, 4), far = start.slice(0, 4) !== year && end.slice(0, 4) !== year;
  const from = part(start, { month: "short", day: "numeric" });
  const to = start.slice(0, 7) === end.slice(0, 7) ? part(end, { day: "numeric" }) : part(end, { month: "short", day: "numeric" });
  return `${from} – ${to}${far ? `, ${end.slice(0, 4)}` : ""}`;
}

/**
 * The weekly reflection's picture before it's written: an open journal with a crescent moon rising from it. Shapes only;
 * each app paints them in the theme's own colours. It replaces a second copy of the week's constellation.
 */
export const waitingScene = {
  box: [300, 132] as const,
  glow: { cx: 150, cy: 52, r: 62 },
  moon: "M162 21A26 26 0 1 0 176 47A20 20 0 1 1 162 21Z",
  cloud: "M22 119C8 119 7 102 21 101C20 87 39 82 46 92C52 75 78 78 80 95C94 92 101 109 91 119Z",
  /** The far cloud is the same shape, turned and a little smaller. */
  cloudFar: "translate(291 14) scale(-.88 .88)",
  pages: ["M150 119C136 108 112 106 88 111L88 86C112 81 136 83 150 94Z", "M150 119C164 108 188 106 212 111L212 86C188 81 164 83 150 94Z"],
  lines: ["M97 92C112 89.5 128 91 141 97", "M97 99C112 96.5 128 98 141 104", "M203 92C188 89.5 172 91 159 97", "M203 99C188 96.5 172 98 159 104"],
  /** Muse stars: centre and height. */
  stars: [{ x: 104, y: 44, h: 17 }, { x: 206, y: 30, h: 21 }, { x: 190, y: 66, h: 10 }, { x: 122, y: 18, h: 9 }, { x: 236, y: 62, h: 11 }, { x: 68, y: 66, h: 10 }],
};
