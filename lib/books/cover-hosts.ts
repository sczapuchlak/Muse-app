/**
 * Hosts book covers come from (catalog lookups, imports, Hardcover, Supabase Storage). The cover route fetches only
 * these, over https, so it can't be pointed at anything else. A cover from another host still shows in Muse; the share
 * card then draws its own cover instead.
 */
const hosts=['covers.openlibrary.org','archive.org','books.google.com','books.googleusercontent.com','googleusercontent.com','assets.hardcover.app','hardcover.app','storage.googleapis.com','media-amazon.com','ssl-images-amazon.com','images-amazon.com','gr-assets.com','supabase.co'];

export function coverHostAllowed(raw:string){
 let url:URL;try{url=new URL(raw);}catch{return false;}
 if(url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443'))return false;
 const host=url.hostname.toLowerCase();
 return hosts.some(h=>host===h||host.endsWith(`.${h}`));
}
