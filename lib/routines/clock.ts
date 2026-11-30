/**
 * The moment, in epoch milliseconds, that never runs backwards. While Muse is awake it follows the monotonic clock, so a
 * device clock that jumps back cannot eat into a timer. iPhones and laptops stop the monotonic clock while asleep, so
 * when the wall clock is ahead on return, that gap was sleep and it counts (running timers count wall-clock time).
 */
export function createClock(wall: () => number, mono: () => number) {
  let baseWall = wall(), baseMono = mono(), last = baseWall;
  return () => {
    const w = wall(), m = baseWall + (mono() - baseMono);
    if (w - m > 1500) { baseWall = w; baseMono = mono(); last = Math.max(last, w); return last; }
    last = Math.max(last, m); return Math.round(last);
  };
}
let shared: (() => number) | null = null;
export const museNow = () => (shared ??= createClock(() => Date.now(), () => typeof performance === "undefined" ? Date.now() : performance.now()))();
