import "server-only";
import {createServerClient} from "@supabase/ssr";
import {createClient} from "@supabase/supabase-js";
import {NextResponse,type NextRequest} from "next/server";
import type {Database} from "@/lib/database.types";
import {authConfig} from "./config";
export function privateResponse<T extends NextResponse>(response:T):T {
  response.headers.set("Cache-Control","private, no-store, max-age=0, must-revalidate");
  response.headers.set("Pragma","no-cache");response.headers.set("Expires","0");
  response.headers.set("Referrer-Policy","no-referrer");
  return response;
}
export function routeAuthClient(request:NextRequest,response:NextResponse) {
  const {url,key,origin}=authConfig();
  return createServerClient<Database>(url,key,{cookies:{
    getAll:()=>request.cookies.getAll(),
    
setAll(values, headers) {
  for (const { name, value, options } of values) {
    request.cookies.set(name, value);

    response.cookies.set(name, value, {
      ...options,
      secure: origin.startsWith("https:"),
    });
  }

  for (const [name, value] of Object.entries(headers)) {
    response.headers.set(name, value);
  }
},

  }});
}
export function trustedOrigin(request:NextRequest) {
  const {origin}=authConfig();
  return request.headers.get("origin") === origin && request.nextUrl.origin === origin;
}
export function clearAuthCookies(request:NextRequest,response:NextResponse) {
  const {url}=authConfig();
  const prefix=`sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
  for(const {name}of request.cookies.getAll())if(name===prefix||name.startsWith(`${prefix}.`)||name.startsWith(`${prefix}-`))response.cookies.set(name,"",{path:"/",maxAge:0,sameSite:"lax"});
  response.cookies.set("muse-auth-return","",{path:"/",maxAge:0,httpOnly:true,sameSite:"lax"});
}

/**
 * Muse for iPhone authenticates API calls with its Supabase access token (`Authorization: Bearer …`), because a native
 * app has no browser cookie. The token is verified with Supabase Auth on every request (never just decoded), and the
 * returned client acts as that person, so row-level security applies exactly as for cookie sessions. Browsers never
 * attach a bearer token by themselves, so this path can't be used for cross-site request forgery; the cookie path
 * keeps its same-origin check, and no CORS headers are added, so other sites still can't read responses.
 */
export function bearerToken(request:NextRequest):string|null {
  const header=request.headers.get("authorization");
  const match=header?.match(/^Bearer ([A-Za-z0-9._-]{20,4096})$/);
  return match?match[1]:null;
}
export async function bearerAuthClient(token:string) {
  const {url,key}=authConfig();
  const client=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const {data,error}=await client.auth.getUser(token);
  return {client,user:error?null:data.user};
}
/** The person behind an API request: a cookie session from Muse's own origin, or a verified bearer token from Muse for iPhone. */
export async function apiAuth(request:NextRequest,response:NextResponse,{requireOrigin}:{requireOrigin:boolean}) {
  const token=bearerToken(request);
  if(token){const {client,user}=await bearerAuthClient(token);return {client,user,via:"bearer" as const,originOk:true};}
  const client=routeAuthClient(request,response),{data}=await client.auth.getUser();
  return {client,user:data.user,via:"cookie" as const,originOk:!requireOrigin||trustedOrigin(request)};
}
