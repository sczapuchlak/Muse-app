import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { privateResponse, routeAuthClient, trustedOrigin } from "@/lib/auth/http";
import { hashToken, shareToken, shareUrl } from "@/lib/lists/share-server";
import { isThemeId } from "@/lib/themes";

/**
 * The owner's share links for one space. Everything runs as the signed-in person (row security applies); the server
 * key is only used to work out a link's token. GET lists the links that are on, POST makes one, DELETE turns one off.
 */
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (error: string, status: number) => privateResponse(NextResponse.json({ error }, { status }));
const COLUMNS = "id,list_id,page_id,include_subpages,theme,show_costs,token_hash,created_at,last_viewed_at";
type Row = { id: string; list_id: string; page_id: string | null; include_subpages: boolean; theme: string | null; show_costs: boolean; token_hash: string; created_at: string; last_viewed_at: string | null };
const view = (r: Row) => { const token = shareToken(r.id);
  // If the server's key ever changes, old links keep working but can't be shown again.
  return { id: r.id, pageId: r.page_id, includeSubpages: r.include_subpages, theme: r.theme, showCosts: r.show_costs, createdAt: r.created_at, lastViewedAt: r.last_viewed_at, url: hashToken(token) === r.token_hash ? shareUrl(token) : null }; };

async function signedIn(request: NextRequest) {
  const base = NextResponse.json({}), client = routeAuthClient(request, base), { data } = await client.auth.getUser();
  return { client, user: data.user, send: (body: unknown) => { const r = NextResponse.json(body); for (const c of base.cookies.getAll()) r.cookies.set(c); return privateResponse(r); } };
}
export async function GET(request: NextRequest) {
  const { client, user, send } = await signedIn(request); if (!user) return fail("Sign in to share.", 401);
  const list = request.nextUrl.searchParams.get("list") ?? ""; if (!uuid.test(list)) return fail("Which space?", 400);
  const { data, error } = await client.from("space_share_links").select(COLUMNS).eq("list_id", list).is("revoked_at", null).order("created_at", { ascending: false });
  return error ? fail("Your links couldn’t be loaded. Please try again.", 503) : send({ links: data.map(view) });
}
export async function POST(request: NextRequest) {
  if (!trustedOrigin(request)) return fail("Use Muse to share.", 403);
  const { client, user, send } = await signedIn(request); if (!user) return fail("Sign in to share.", 401);
  const b = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!b || typeof b.listId !== "string" || !uuid.test(b.listId) || !(b.pageId === null || (typeof b.pageId === "string" && uuid.test(b.pageId)))) return fail("That can’t be shared.", 400);
  const id = randomUUID(), theme = typeof b.theme === "string" && isThemeId(b.theme) ? b.theme : null;
  const { data, error } = await client.from("space_share_links").insert({ id, list_id: b.listId, page_id: b.pageId as string | null, include_subpages: b.includeSubpages !== false, theme, show_costs: b.showCosts === true, token_hash: hashToken(shareToken(id)) }).select(COLUMNS).single();
  return error ? fail("The link couldn’t be made. Please try again.", 503) : send({ link: view(data) });
}
export async function DELETE(request: NextRequest) {
  if (!trustedOrigin(request)) return fail("Use Muse to share.", 403);
  const { client, user, send } = await signedIn(request); if (!user) return fail("Sign in to share.", 401);
  const id = request.nextUrl.searchParams.get("id") ?? ""; if (!uuid.test(id)) return fail("Which link?", 400);
  const { data, error } = await client.from("space_share_links").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("revoked_at", null).select("id");
  return error ? fail("The link is still on. Please try again.", 503) : send({ off: data.length > 0 });
}
