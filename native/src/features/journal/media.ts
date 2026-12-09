import {Platform} from 'react-native';
import * as Picker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {File} from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import {supabase} from '@native/lib/supabase';
import {PREVIEW} from '@native/data/preview';
import type {MessageImage} from '@/lib/journal/model';
import {IMAGE_BUCKET} from '@/lib/journal/persistence';
export type JournalPhoto={key:string;uri:string;thumbnailUri:string;width:number;height:number;mime:string;name:string;stored?:MessageImage};
const bytes=async(uri:string)=>Platform.OS==='web'?await(await fetch(uri)).arrayBuffer():await new File(uri).arrayBuffer();
const digest=async(body:ArrayBuffer)=>Array.from(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,body))).map(n=>n.toString(16).padStart(2,'0')).join('');
/** Same 8 MB/40 MP limits, 1600/400px images, private content paths and verified uploads as uploadBoardImage. Picking creates no entry. */
export async function pickJournalPhotos(room:number):Promise<JournalPhoto[]>{
 if(room<=0)return [];
 const picked=await Picker.launchImageLibraryAsync({mediaTypes:['images'],quality:1,allowsMultipleSelection:true,selectionLimit:room});
 if(picked.canceled)return [];
 const result:JournalPhoto[]=[];
 for(const asset of picked.assets.slice(0,room)){
  const size=asset.fileSize??(Platform.OS==='web'?asset.file?.size:new File(asset.uri).size);
  if(!asset.width||!asset.height||!size||size>8388608||asset.width*asset.height>40000000)throw Error('Choose a photo under 8 MB and 40 megapixels.');
  const prepare=async(max:number,format:SaveFormat)=>{
   const context=ImageManipulator.manipulate(asset.uri);
   if(Math.max(asset.width,asset.height)>max)context.resize(asset.width>=asset.height?{width:max}:{height:max});
   let ref;try{ref=await context.renderAsync();return await ref.saveAsync({format,compress:format===SaveFormat.JPEG?.88:.85});}finally{ref?.release();context.release();}
  };
  let image,thumb,mime='image/webp';
  try{image=await prepare(1600,SaveFormat.WEBP);thumb=await prepare(400,SaveFormat.WEBP);}catch{mime='image/jpeg';image=await prepare(1600,SaveFormat.JPEG);thumb=await prepare(400,SaveFormat.JPEG);}
  result.push({key:crypto.randomUUID(),uri:image.uri,thumbnailUri:thumb.uri,width:image.width,height:image.height,mime,name:asset.fileName??'Photo'});
 }
 return result;
}
export async function uploadJournalPhoto(photo:JournalPhoto,userId:string,conversationId:string,position:number):Promise<Omit<MessageImage,'id'|'messageId'>>{
 if(photo.stored){const image=photo.stored;if(!PREVIEW&&!image.path.startsWith(`${userId}/${conversationId}/`))throw Error('This photo belongs to another entry. Add it from your library.');return {position,path:image.path,thumbnailPath:image.thumbnailPath,width:image.width,height:image.height,mime:image.mime};}
 if(PREVIEW)return {position,path:photo.uri,thumbnailPath:photo.thumbnailUri,width:photo.width,height:photo.height,mime:photo.mime};
 const client=supabase(),{data,error}=await client.auth.getUser();if(error||data.user?.id!==userId)throw Error('Your account changed. Please try again.');
 const main=await bytes(photo.uri),small=await bytes(photo.thumbnailUri),hash=await digest(main),id=`${hash.slice(0,8)}-${hash.slice(8,12)}-${hash.slice(12,16)}-${hash.slice(16,20)}-${hash.slice(20,32)}`,ext=photo.mime==='image/jpeg'?'jpg':'webp';
 const path=`${userId}/${conversationId}/${id}.${ext}`,thumbnailPath=`${userId}/${conversationId}/${id}.thumb.${ext}`,storage=client.storage.from(IMAGE_BUCKET);
 const upload=async(name:string,body:ArrayBuffer)=>{
  const result=await storage.upload(name,body,{contentType:photo.mime,upsert:false});if(!result.error)return;
  const saved=await storage.download(name);if(saved.error||!saved.data||await digest(await saved.data.arrayBuffer())!==await digest(body))throw Error('Image upload was not confirmed. Retry the same image.');
 };
 await upload(path,main);await upload(thumbnailPath,small);
 return {position,path,thumbnailPath,width:photo.width,height:photo.height,mime:photo.mime};
}
