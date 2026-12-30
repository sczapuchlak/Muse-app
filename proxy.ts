import {createServerClient} from "@supabase/ssr";
import {NextResponse,type NextRequest} from "next/server";
import type {Database} from "@/lib/database.types";
import {authConfig} from "@/lib/auth/config";
import {bearerToken,privateResponse} from "@/lib/auth/http";
import {isPublicAuthPath,safeReturnPath,sharedPagePath} from "@/lib/auth/paths";
import {shareIsOpen} from "@/lib/lists/share-server";

/**
 * Shared pages (/s/…) are the only part of Muse open without signing in. They never touch the visitor's session, are
 * never cached or indexed, never send their address on, and the browser may only talk to Muse itself (no database).
 */
const dev=process.env.NODE_ENV==='development';
const sharedPolicy=["default-src 'none'",`script-src 'self' 'unsafe-inline'${dev?" 'unsafe-eval'":''}`,"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","font-src 'self'",`connect-src 'self'${dev?' ws:':''}`,"manifest-src 'self'","base-uri 'none'","form-action 'none'","frame-ancestors 'none'"].join('; ');
function sharedResponse(response:NextResponse){
  privateResponse(response);
  response.headers.set('X-Robots-Tag','noindex, nofollow, noarchive');response.headers.set('X-Content-Type-Options','nosniff');
  response.headers.set('Content-Security-Policy',sharedPolicy);
  return response;
}
async function sharedPage(request:NextRequest,token:string,photo:boolean){
  if(!['GET','HEAD'].includes(request.method))return sharedResponse(NextResponse.json({error:'Read only.'},{status:405}));
  // Pages answer a real 404 before anything renders. Photos check the link themselves.
  let status=200;
  if(!photo)try{if(!await shareIsOpen(token))status=404;}catch(error){console.error(error instanceof Error?error.message:'Share link lookup failed.');status=503;}
  // The visitor's cookies stop here: a signed-in Muse account never reaches a shared page.
  const headers=new Headers(request.headers);headers.delete('cookie');
  return sharedResponse(status!==200?NextResponse.rewrite(new URL('/shared-unavailable',request.url),{status,request:{headers}}):NextResponse.next({request:{headers}}));
}

export async function proxy(request:NextRequest) {
  let response=NextResponse.next({request});
  const path=request.nextUrl.pathname;
  let origin:string|undefined;
  try {
    const configuration=authConfig();
    const {url,key}=configuration;origin=configuration.origin;
    if(request.nextUrl.origin!==origin){
      if(!['GET','HEAD'].includes(request.method))return privateResponse(NextResponse.json({error:'Use the configured Muse origin.'},{status:403}));
      const canonical=new URL(origin);canonical.pathname=path;canonical.search=request.nextUrl.search;
      return privateResponse(NextResponse.redirect(canonical));
    }
    if(path==='/s'||path.startsWith('/s/')||path==='/shared-unavailable'){
      const shared=sharedPagePath(path);
      if(shared)return await sharedPage(request,shared.token,shared.photo);
      return sharedResponse(NextResponse.rewrite(new URL('/shared-unavailable',request.url),{status:404}));
    }
    if(isPublicAuthPath(path)&&path!=="/login")return privateResponse(response);
    // Muse for iPhone: these routes verify a bearer token themselves (lib/auth/http.ts apiAuth); only these routes,
    // only with a well-formed token. Everything else, and every cookie request, is checked here as before.
    if((path==="/api/journal/ai"||path==="/api/astrology/forecast")&&bearerToken(request))return privateResponse(response);
    const client=createServerClient<Database>(url,key,{cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll(values,headers){
        for(const {name,value}of values)request.cookies.set(name,value);
        const previous=response.cookies.getAll();
        response=NextResponse.next({request});
        for(const cookie of previous)response.cookies.set(cookie);
        for(const {name,value,options}of values)response.cookies.set(name,value,{...options,secure:configuration.origin.startsWith("https:")});
        for(const [name,value]of Object.entries(headers))response.headers.set(name,value);
      },
    }});
    const {data,error}=await client.auth.getUser();
    const destination=new URL("/login",origin);
    if(!data.user&&path!=="/login"){
      destination.searchParams.set("next",safeReturnPath(`${path}${request.nextUrl.search}`));
      if(error?.name==="AuthRetryableFetchError"||Number(error?.status)>=500)destination.searchParams.set("notice","unavailable");
    }else if(data.user&&path==="/login"){
      const target=new URL(safeReturnPath(request.nextUrl.searchParams.get("next")),origin);
      const redirect=NextResponse.redirect(target);
      for(const cookie of response.cookies.getAll())redirect.cookies.set(cookie);
      return privateResponse(redirect);
    }else return privateResponse(response);
    const redirect=NextResponse.redirect(destination);
    for(const cookie of response.cookies.getAll())redirect.cookies.set(cookie);
    return privateResponse(redirect);
  }catch{
    // Public sign-in can explain unavailable configuration. Never render private content on failure.
    if(!origin)return privateResponse(NextResponse.json({error:'Sign-in configuration is unavailable.'},{status:503}));
    if(isPublicAuthPath(path))return privateResponse(response);
    return privateResponse(NextResponse.redirect(new URL('/login?notice=unavailable',origin)));
  }
}
// Public, credential-free assets: icons and the web app manifest must load before sign-in (iOS install, browser tabs).
export const config={matcher:["/((?!_next/|favicon.ico|atmosphere/|vision-assets/|themes/[\\w-]+\\.webp$|(?:window|globe|next|vercel|file)\\.svg$|manifest\\.webmanifest$|(?:icon-192|icon-512|icon-maskable-512|apple-touch-icon|favicon-16x16|favicon-32x32)\\.png$).*)"]};
