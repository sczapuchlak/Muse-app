import { useId } from "react";
import { artFocus, artSrc } from "@/lib/lists/art";

/** A small stable number from a string, so each space keeps its own hills and sun position. */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** A smooth wave across the 400-wide scene (a sine of four arcs), closed down to the bottom edge. */
function hill(y: number, amp: number, phase: number, w = 400) {
  const a = phase ? amp : -amp, rest = Array.from({ length: w / 100 - 1 }, (_, i) => ` T${(i + 2) * 100} ${y}`).join("");
  return `M0 ${y} Q50 ${y + a} 100 ${y}${rest} L${w} 120 L0 120Z`;
}

/**
 * Library card cover (Nov 30, round 3: "pretty images, even if it's just illustrations"): a full-width landscape in
 * the space's own colours: a rich sky, a glowing sun (or moon), three rolling hills in deepening tones, and one detail
 * for its kind. Seeded by the space id so no two are the same. Decorative; the card's words carry the meaning.
 */
/** `wide` draws a 1200-wide panorama for full-width headers, so the details keep their size instead of zooming in. */
export function SpaceScene(props: { kind: string; seed: string; wide?: boolean }) {
  const src = artSrc(props.kind, props.wide);
  // eslint-disable-next-line @next/next/no-img-element -- bundled art, already sized
  return src ? <img className="muse-scene muse-scene-art" src={src} style={{ objectPosition: `50% ${artFocus(props.kind)}%` }} alt="" loading="lazy" decoding="async" /> : <DrawnScene {...props} />;
}
function DrawnScene({ kind, seed, wide }: { kind: string; seed: string; wide?: boolean }) {
  const id = useId().replace(/:/g, ""), h = hash(seed), w = wide ? 1200 : 400, sunX = (70 + (h % 260)) * (wide ? 2.6 : 1), sunY = 30 + (h >> 4) % 14, p = (h >> 8) % 2;
  const copies = wide ? [0, 800] : [0];
  return <svg className="muse-scene" data-kind={kind} viewBox={`0 0 ${w} 120`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" className="muse-scene-sky-a" /><stop offset=".55" className="muse-scene-sky-b" /><stop offset="1" className="muse-scene-sky-c" /></linearGradient>
      <radialGradient id={`${id}-glow`}><stop offset="0" className="muse-scene-glow-a" /><stop offset="1" className="muse-scene-glow-b" /></radialGradient>
    </defs>
    <rect width={w} height="120" fill={`url(#${id}-sky)`} />
    <circle cx={sunX} cy={sunY} r="62" fill={`url(#${id}-glow)`} />
    <circle className="muse-scene-sun" cx={sunX} cy={sunY} r={kind === "space" || kind === "template" ? 15 : 19} />
    {(kind === "space" || kind === "template") && <circle className="muse-scene-sky-cut" cx={sunX + 7} cy={sunY - 5} r="14" />}
    {copies.map((dx) => <g key={dx} transform={`translate(${dx} 0)`}>{kind === "checklist" && <><path className="muse-scene-cloud" d="M40 46a14 14 0 0 1 27-5 11 11 0 0 1 19 9H34a9 9 0 0 1 6-4Z" /><path className="muse-scene-cloud" d="M300 38a11 11 0 0 1 21-4 9 9 0 0 1 15 7h-41a7 7 0 0 1 5-3Z" /><path className="muse-scene-line" d="M228 52l6 4 6-4M248 44l5 3 5-3" /></>}</g>)}
    {(wide ? [440] : [0]).map((dx) => <g key={dx} transform={`translate(${dx} 0)`}>{kind === "trip" && <><path className="muse-scene-trail" d={`M24 ${70 - p * 6}C110 ${30 + p * 6} 200 62 286 36`} /><path className="muse-scene-plane" d="M286 36l30-14-12 26-6-9Z" /><path className="muse-scene-plane-fold" d="M298 39l18-17" /></>}</g>)}
    {copies.map((dx) => <g key={dx} transform={`translate(${dx} 0)`}>{kind === "routine" && [[60, 56, 9], [92, 38, 6], [330, 50, 10], [354, 28, 6], [300, 32, 4]].map(([x, y, r], i) => <circle key={i} className="muse-scene-bubble" cx={x} cy={y} r={r} />)}</g>)}
    {copies.map((dx) => <g key={dx} transform={`translate(${dx} 0)`}>{kind === "gifts" && [[40, 34], [90, 54], [150, 24], [250, 46], [320, 22], [360, 56]].map(([x, y], i) => <rect key={i} className="muse-scene-confetti" data-i={i % 3} x={x} y={y} width="7" height="3" rx="1.5" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} />)}</g>)}
    <path className="muse-scene-hill" data-l="3" d={hill(70 + p * 5, 12, p, w)} />
    <path className="muse-scene-hill" data-l="2" d={hill(86, 10, 1 - p, w)} />
    {kind === "home" && <g className="muse-scene-house" transform={`translate(${250 - p * 120 + (wide ? 420 : 0)} 62)`}><path d="M0 22L20 4l20 18v22H0Z" /><rect className="muse-scene-window" x="15" y="26" width="10" height="10" rx="1.5" /></g>}
    <path className="muse-scene-hill" data-l="1" d={hill(102, 8, p, w)} />
    {copies.concat(wide ? [400] : []).flatMap((dx) => [[30, 16], [180, 12], [372, 18], [130, 34]].map(([x, y], i) => <circle key={`${dx}-${i}`} className="muse-scene-star" cx={x + dx} cy={y} r={i % 2 ? 1.2 : 1.7} />))}
  </svg>;
}
