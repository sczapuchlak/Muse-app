import { navigation } from "@/lib/navigation";
import {whimsyExperiences} from '@/lib/whimsy/models';
const destinations = new Set([...navigation.map(item => item.href),...whimsyExperiences.map(id=>`/whimsy/${id}`),'/mood','/friends','/profile/customize','/appearance/atelier','/atelier','/preview/spaces-2']);
const base = "http://muse.local";
/** Return paths never escape the app, target auth endpoints, or become protocol-relative. */
export function safeReturnPath(input: unknown): string {
  if (typeof input !== "string" || input.length>2048 || !input.startsWith("/") || input.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(input)) return "/";
  try {
    const url = new URL(input, base);
    if (url.origin !== base || !destinations.has(url.pathname)) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return "/"; }
}
/** Read-only shared pages (Spaces): `/s/<token>` and its photos. The token is the only key; nothing else under /s opens. */
export function sharedPagePath(path: string): { token: string; photo: boolean } | null {
  const m = /^\/s\/([A-Za-z0-9_-]{43})(\/photo\/[A-Za-z0-9_-]{1,1024})?$/.exec(path);
  return m ? { token: m[1], photo: !!m[2] } : null;
}
export function isPublicAuthPath(path: string) {
  return (
    path === "/login" ||
    path === "/login-preview" ||
    [
      "/auth/link",
      "/auth/verify",
      "/auth/confirm",
      "/auth/logout",
      "/auth/oauth/google",
      "/auth/oauth/callback",
      // #112 Background Google sync from Supabase pg_cron: no session; the route itself requires the shared secret.
      "/api/google/cron",
    ].includes(path)
  );
}

export function validLoginEmail(input:unknown): input is string {
  return typeof input === "string" && input.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}
export const returnCookie = "muse-auth-return";
export const authMessages:Record<string,string> = {
  "link-expired":"That link has expired or has already been used. Request a fresh one below.",
  "invite-expired":"That invitation has expired or was already used. If you already accepted it, sign in here with Google, a passkey or an email code. Otherwise, ask the person who invited you to send a new invitation.",
  "invalid-link":"That sign-in link is incomplete or invalid. Request a fresh one below.",
  "unavailable":"Sign-in is temporarily unavailable. Please try again.",
  "signed-out":"You’re signed out.",
  "account-deleted":"Your account and saved Muse data have been deleted.",
  "signed-out-local":"You’re signed out of this browser. Server session revocation could not be confirmed.",
  "session-expired":"Your session has ended. Sign in again to return to Muse.",
  "sent":"If this address has an invitation, a sign-in link is on its way. Check your email inbox.",
"oauth-error": "Google sign-in couldn't be completed. Try again or use your email code.",

};

export function authNoticeMessage(notice:string):string|undefined{return Object.hasOwn(authMessages,notice)?authMessages[notice]:undefined;}
