import { NextResponse } from "next/server";
import { openSharePhoto } from "@/lib/lists/share-server";

/** One photo from a shared page. Works only while its link is on; the address says nothing about where it's stored. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; key: string }> }) {
  const { token, key } = await params, headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
  const photo = key.length <= 1024 ? await openSharePhoto(token, key).catch(() => null) : null;
  if (!photo) return new NextResponse(null, { status: 404, headers });
  return new NextResponse(photo.body, { headers: { ...headers, "Content-Type": photo.type, "Content-Security-Policy": "default-src 'none'; sandbox" } });
}
