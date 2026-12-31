"use client";
import { memo, type ReactNode } from "react";
import { MuseMark, type MuseMarkIcon, type MuseTone } from "../design/MuseHeading";
import { MUSE_STAR_PATH } from "../MuseStar";
import type { Message, MessageImage } from "@/lib/journal/model";
import { MessagePhotos } from "./MessagePhotos";
import { MuseAvatar } from "../profile/MuseAvatar";
import { useMyIdentityChrome } from "@/lib/social/my-avatar";
import { useJournal } from "./useJournal";

export const timeLabel = (iso: string, timeZone: string) => { try { return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone }); } catch { return ""; } };

/**
 * Paragraphs survive exactly as written or dictated; blank lines become paragraph breaks. With `anchored`, each
 * paragraph records where it starts in the original text (so a selection maps back to exact positions), and `marks`
 * paints saved highlights as soft <mark>s without changing a single character.
 */
export function Prose({ text, anchored, marks }: { text: string; anchored?: boolean; marks?: { start: number; end: number; ids: string[] }[] }) {
  const paras: [number, string][] = []; const re = /\n{2,}/g; let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) { paras.push([last, text.slice(last, m.index)]); last = m.index + m[0].length; }
  paras.push([last, text.slice(last)]);
  return <>{paras.map(([start, p]) => <p key={start} data-start={anchored ? start : undefined}>{marks?.length ? paint(p, start, marks) : p}</p>)}</>;
}
function paint(p: string, at: number, marks: { start: number; end: number; ids: string[] }[]) {
  const out: ReactNode[] = []; let i = 0;
  for (const mk of marks) {
    const s = Math.max(mk.start - at, 0), e = Math.min(mk.end - at, p.length);
    if (e <= 0 || s >= p.length || e <= s) continue;
    if (s > i) out.push(p.slice(i, s));
    out.push(<mark key={`${mk.ids[0]}-${at}`} className="mj-hl" data-hl={mk.ids.join(" ")} id={mk.start >= at && mk.start - at === s ? `hl-${mk.ids[0]}` : undefined}>{p.slice(s, e)}</mark>);
    i = e;
  }
  if (i < p.length) out.push(p.slice(i));
  return out;
}

export type ThreadMessage = Pick<Message, "id" | "role" | "body" | "createdAt" | "correctedAt"> & { companionVersionId?: string | null; pending?: boolean; streaming?: boolean; failed?: boolean; marked?: boolean; images?: MessageImage[]; previews?: string[]; replyTo?: string | null; guideQuestionId?: string | null; guideQuestion?: string | null;
  /** The row a streamed reply was written in: the saved reply keeps it, so finishing never rebuilds (or re-animates) it. */
  rowKey?: string };
type Who = { name: string; icon: string; tone: MuseTone };
type Marks = { start: number; end: number; ids: string[] }[];

/**
 * The conversation as an editorial dialogue. Your words sit on a softly inked card to the right, in the interface face;
 * the companion answers from the left in the reading face, under its small mark. The thread uses the page's full width and
 * each message keeps a readable measure; the words themselves always read from the left. Bookmarked messages carry a fine accent.
 */
export function Thread({ messages, companion, companionFor, timeZone, actions, empty, onReattach, highlights, noTimes }: {
  messages: ThreadMessage[]; companion: { name: string; icon: string; tone: MuseTone } | null; timeZone: string;
  /** Imported entries whose source exported no times of day: show none rather than an invented one. */ noTimes?: boolean;
  /** Who wrote this reply (a conversation may switch companions); defaults to `companion`. */
  companionFor?: (m: ThreadMessage) => { name: string; icon: string; tone: MuseTone };
  actions?: (m: ThreadMessage) => ReactNode; empty?: ReactNode;
  /** In an open conversation: attach an earlier photo to the next message. */
  onReattach?: (img: MessageImage) => void;
  /** Saved highlights per message id (already placed and merged); bodies render with exact positions when given. */
  highlights?: Map<string, { start: number; end: number; ids: string[] }[]>;
}) {
  if (!messages.length) return <>{empty}</>;
  return <ol className="mj-thread" aria-label="Conversation">
    {messages.map((m) => <MessageRow key={m.rowKey ?? m.id} m={m} who={m.role === "assistant" ? companionFor?.(m) ?? companion : null} timeZone={timeZone} noTimes={noTimes}
      actions={actions} onReattach={onReattach} anchored={Boolean(highlights)} marks={highlights?.get(m.id)} />)}
  </ol>;
}

/** Your own face beside your words: the avatar you chose, or a small star in the journal's colours. */
function YouMark() {
  const { avatarId, creator } = useMyIdentityChrome(useJournal().userId);
  return <span className="mj-you" aria-hidden="true">{avatarId ? <MuseAvatar id={avatarId} size={26} decorative creator={creator} /> : <svg viewBox="0 0 24 40"><path d={MUSE_STAR_PATH} /></svg>}</span>;
}

/** One message. Memoized: while a reply streams in, only the streaming row re-renders, never the whole conversation
 *  (a long entry otherwise re-parsed every paragraph on every word, which is what made long talks stall). */
const MessageRow = memo(function MessageRow({ m, who, timeZone, noTimes, actions, onReattach, anchored, marks }: {
  m: ThreadMessage; who: Who | null; timeZone: string; noTimes?: boolean; actions?: (m: ThreadMessage) => ReactNode; onReattach?: (img: MessageImage) => void; anchored: boolean; marks?: Marks;
}) {
  return <li id={`m-${m.id}`} data-message-id={m.id} className="mj-message" style={who ? ({ "--who-ink": `var(--chart-${who.tone})` } as React.CSSProperties) : undefined} data-role={m.role} data-pending={m.pending || undefined} data-streaming={m.streaming || undefined} data-failed={m.failed || undefined} data-marked={m.marked || undefined}>
      <div className="mj-message-who type-meta">
        {m.role === "assistant" ? <><MuseMark icon={(who?.icon ?? "sparkle") as MuseMarkIcon} tone={who?.tone ?? 5} size="sm" /><span>{who?.name ?? "Companion"}</span></> : <span>You</span>}
        {!noTimes && <time dateTime={m.createdAt}>{m.pending ? "Saving…" : m.failed ? "Not saved" : timeLabel(m.createdAt, timeZone)}</time>}
        {m.correctedAt && <span title="You corrected this message; the original is kept.">· corrected</span>}
        {actions && <span className="mj-message-actions">{actions(m)}</span>}
        {m.role === "user" && <YouMark />}
      </div>
      {m.role === "user" && m.guideQuestion && <p className="mj-guide-asked type-meta"><span aria-hidden="true">✦ </span>{m.guideQuestion}</p>}
      <div className={`mj-message-body ${m.role === "assistant" ? "type-reading" : "type-body"}`}><Prose text={m.body} anchored={anchored} marks={marks} />{m.streaming && <span className="mj-caret" aria-hidden="true" />}</div>
      {m.role === "user" && <MessagePhotos images={m.images} previews={m.previews} onReattach={onReattach} />}
    </li>;
}, (a, b) => a.m === b.m && a.timeZone === b.timeZone && a.noTimes === b.noTimes && a.actions === b.actions && a.onReattach === b.onReattach && a.anchored === b.anchored && a.marks === b.marks
  && a.who?.name === b.who?.name && a.who?.icon === b.who?.icon && a.who?.tone === b.who?.tone);

/** Three small Muse stars that light in turn while the companion is thinking. */
export function Thinking({ name }: { name: string }) {
  return <div className="mj-thinking" role="status">
    <svg viewBox="0 0 64 24" aria-hidden="true"><line x1="10" y1="16" x2="32" y2="7" /><line x1="32" y1="7" x2="54" y2="14" />
      {[[10, 16, 0.32], [32, 7, 0.4], [54, 14, 0.28]].map(([x, y, s], i) => <path key={i} d={MUSE_STAR_PATH} transform={`translate(${x - 12 * s} ${y - 20 * s}) scale(${s})`} style={{ animationDelay: `${i * 0.22}s` }} />)}
    </svg>
    <em>{name} is thinking…</em>
  </div>;
}
