import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { authConfig } from "@/lib/auth/config";
import { createMuseAdminClient } from "@/lib/supabase/admin";
import { todayInTimeZone } from "@/lib/dates";
import { blockFromRow } from "./blocks";
import { isDone, itemFromRow, listFromRow, pageFromRow, sectionFromRow } from "./model";
import { eventFromRow } from "./schedule";
import { isPhotoPath, shareSnapshot, sharedPages, type SharedSpace } from "./share";

/**
 * Share links, server side. A link's token is a 256-bit HMAC of its random id under a key only this server has, so the
 * owner can copy the link again later while the database holds nothing but its SHA-256 hash. Visitors never talk to
 * the database: this file reads with the server key, runs the filter (share.ts) and hands over the filtered copy.
 */
export const shareTokenPattern = /^[A-Za-z0-9_-]{43}$/;
const BUCKET = "constellation-images";
const derived = (use: string) => { const s = process.env.SUPABASE_SECRET_KEY; if (!s) throw new Error("Sharing isn’t configured."); return Buffer.from(hkdfSync("sha256", s, "muse-space-share", use, 32)); };
export const shareToken = (linkId: string) => createHmac("sha256", derived("token")).update(linkId).digest("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const shareUrl = (token: string) => `${authConfig().origin}/s/${token}`;

/** Photos: the storage path (which names the owner) is encrypted, tied to this link and good for an hour. */
const HOUR = 3_600_000;
export function sealPhoto(path: string, tokenHash: string, now = Date.now()) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", derived("photo"), iv); c.setAAD(Buffer.from(tokenHash));
  const body = Buffer.concat([c.update(JSON.stringify([path, now + HOUR]), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
export function openPhoto(sealed: string, tokenHash: string, now = Date.now()): string | null {
  try {
    const raw = Buffer.from(sealed, "base64url"), d = createDecipheriv("aes-256-gcm", derived("photo"), raw.subarray(0, 12)); d.setAAD(Buffer.from(tokenHash)); d.setAuthTag(raw.subarray(12, 28));
    const [path, until] = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8")) as [string, number];
    return typeof path === "string" && until > now ? path : null;
  } catch { return null; }
}

type Row = Record<string, unknown>;
type Gate = { user_id: string; page_id: string | null; pages: Row[] };
type Opened = { link: { user_id: string; page_id: string | null; include_subpages: boolean; theme: string | null; show_costs: boolean }; list: Row; pages: Row[]; sections: Row[]; blocks: Row[]; items: Row[]; events: Row[]; time_zone: string | null };
/** The database only answers for a link that is on (see the migration); the server key can't read these tables otherwise. */
async function ask<T>(fn: "space_share_gate" | "open_space_share", hash: string): Promise<T | null> {
  const { data, error } = await createMuseAdminClient().rpc(fn, { hash });
  if (error) throw new Error(`Share link lookup failed (${error.code}).`);
  return data as T | null;
}
async function gate(token: string): Promise<{ hash: string; owner: string } | null> {
  if (!shareTokenPattern.test(token)) return null;
  const hash = hashToken(token), g = await ask<Gate>("space_share_gate", hash);
  if (!g || (g.page_id && !sharedPages(g.pages.map(pageFromRow), { pageId: g.page_id, includeSubpages: false, showCosts: false }))) return null;
  return { hash, owner: g.user_id };
}
/** Does this link open anything right now? The proxy asks before a page renders, so a turned-off link is a real 404. */
export const shareIsOpen = async (token: string) => !!await gate(token);

/** Everything a visitor may see, filtered fresh on every request. */
export async function openShare(token: string): Promise<{ shared: SharedSpace; theme: string | null; today: string } | null> {
  if (!shareTokenPattern.test(token)) return null;
  const hash = hashToken(token), d = await ask<Opened>("open_space_share", hash); if (!d) return null;
  const today = todayInTimeZone(d.time_zone || "UTC"), events = d.events.map(eventFromRow);
  const out = shareSnapshot({ list: listFromRow(d.list), pages: d.pages.map(pageFromRow), sections: d.sections.map(sectionFromRow), blocks: d.blocks.map(blockFromRow), items: d.items.map(itemFromRow), done: (i) => isDone(i, events, today) },
    { pageId: d.link.page_id, includeSubpages: d.link.include_subpages, showCosts: d.link.show_costs },
    { photo: (path) => `/s/${token}/photo/${sealPhoto(path, hash)}`, ownHosts: [new URL(authConfig().origin).hostname] });
  if (!out) return null;
  await createMuseAdminClient().rpc("note_space_share_view", { hash });
  return { shared: out.shared, theme: d.link.theme, today };
}

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
export async function openSharePhoto(token: string, sealed: string): Promise<{ body: Blob; type: string } | null> {
  const found = await gate(token); if (!found) return null;
  const path = openPhoto(sealed, found.hash), type = path ? TYPES[path.split(".").pop()!.toLowerCase()] : undefined;
  if (!type || !isPhotoPath(path, found.owner)) return null;
  const { data, error } = await createMuseAdminClient().storage.from(BUCKET).download(path);
  return error || !data ? null : { body: data, type };
}
