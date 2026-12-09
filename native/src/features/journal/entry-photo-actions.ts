import * as P from '@/lib/journal/persistence';
import type {Conversation,JournalImage,MessageImage} from '@/lib/journal/model';
import type {JournalPhoto} from './media';
type UploadPhoto=(photo:JournalPhoto,userId:string,conversationId:string,position:number)=>Promise<Omit<MessageImage,'id'|'messageId'>>;
type Client=Parameters<typeof P.updateMeta>[0];
/** Entry-level photos are metadata, never sent as message attachments or included in an AI request. */
export async function addEntryPhotos(client:Client,userId:string,conversation:Conversation,photos:JournalPhoto[],upload:UploadPhoto,local=false){
 const fresh=await P.refreshConversation(client,userId,conversation.id);if(!fresh)throw Error('This entry is no longer available.');
 if(fresh.images.length+photos.length>20)throw Error('Up to 20 photos per entry.');
 const added:JournalImage[]=[];
 for(const [i,photo] of photos.entries()){
  const image=await upload(photo,userId,conversation.id,i),id=local?photo.key:image.path.split('/').at(-1)!.replace(/\.[^.]+$/,'');
  added.push({id,path:image.path,thumbnailPath:image.thumbnailPath,width:image.width,height:image.height,caption:'',alt:''});
 }
 // Re-read after upload so another device's metadata/photo additions survive this append.
 const current=await P.refreshConversation(client,userId,conversation.id);if(!current)throw Error('This entry is no longer available.');
 const images=[...current.images,...added.filter(image=>!current.images.some(x=>x.id===image.id))];
 if(images.length>20)throw Error('Up to 20 photos per entry.');
 return P.updateMeta(client,userId,{...current,images});
}
export async function captionEntryPhoto(client:Client,userId:string,conversation:Conversation,imageId:string,text:string){
 const fresh=await P.refreshConversation(client,userId,conversation.id);if(!fresh||!fresh.images.some(i=>i.id===imageId))throw Error('This photo is no longer on the entry.');
 return P.updateMeta(client,userId,{...fresh,images:fresh.images.map(i=>i.id===imageId?{...i,caption:text.trim().slice(0,300),alt:text.trim().slice(0,200)}:i)});
}
export async function removeEntryPhoto(client:Client,userId:string,conversation:Conversation,imageId:string,local=false){
 const fresh=await P.refreshConversation(client,userId,conversation.id);if(!fresh)throw Error('This entry is no longer available.');
 const image=fresh.images.find(i=>i.id===imageId);if(!image)return {conversation:fresh,cleanupDeferred:false};
 const saved=await P.updateMeta(client,userId,{...fresh,images:fresh.images.filter(i=>i.id!==imageId)});
 if(local||/^(data:|blob:|file:)/.test(image.path))return {conversation:saved,cleanupDeferred:false};
 // Content-addressed files can also belong to a sent message. Never delete those shared references.
 try{
  if(!image.path.startsWith(`${userId}/${conversation.id}/`))return {conversation:saved,cleanupDeferred:true};
  if(saved.images.some(i=>i.path===image.path||i.thumbnailPath===image.thumbnailPath))return {conversation:saved,cleanupDeferred:false};
  const references=await client.from('journal_message_images').select('id',{count:'exact',head:true}).eq('user_id',userId).eq('conversation_id',conversation.id).eq('path',image.path);
  if(references.error||references.count==null)return {conversation:saved,cleanupDeferred:true};
  if(references.count>0)return {conversation:saved,cleanupDeferred:false};
  const result=await client.storage.from(P.IMAGE_BUCKET).remove([image.path,image.thumbnailPath]);
  return {conversation:saved,cleanupDeferred:!!result.error};
 }catch{return {conversation:saved,cleanupDeferred:true};}
}
