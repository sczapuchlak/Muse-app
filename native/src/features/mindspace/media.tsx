import React,{useEffect,useState} from 'react';
import {Platform,View} from 'react-native';
import {Image} from 'expo-image';
import * as Picker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {File} from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import type {BoardImage} from '@/lib/constellation-board';
import {supabase} from '@native/lib/supabase';
import {PREVIEW} from '@native/data/preview';
import {MuseButton} from '@native/components/MusePrimitives';
import {Text} from '@native/components/Text';
const bucket='constellation-images';
const hash=async(bytes:ArrayBuffer)=>Array.from(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,bytes))).map(n=>n.toString(16).padStart(2,'0')).join('');
/** Same private bucket, content IDs, limits and image/thumbnail paths as Muse Web. */
export async function pickPrivatePhoto(userId:string,recordId:string):Promise<BoardImage|null>{
 const picked=await Picker.launchImageLibraryAsync({mediaTypes:['images'],quality:1});if(picked.canceled)return null;const asset=picked.assets[0];
 if((asset.fileSize??0)>8388608||asset.width*asset.height>40000000)throw Error('Choose an image under 8 MB and 40 megapixels.');
 const prepare=async(max:number)=>{const context=ImageManipulator.manipulate(asset.uri);if(Math.max(asset.width,asset.height)>max)context.resize(asset.width>=asset.height?{width:max}:{height:max});const ref=await context.renderAsync();try{return await ref.saveAsync({format:SaveFormat.WEBP,compress:.85});}finally{ref.release();context.release();}};
 const image=await prepare(1600),thumb=await prepare(400),bytes=async(uri:string)=>Platform.OS==='web'?await (await fetch(uri)).arrayBuffer():await new File(uri).arrayBuffer();
 if(PREVIEW)return {id:crypto.randomUUID(),path:image.uri,thumbnailPath:thumb.uri,name:asset.fileName??'Photo',alt:'',width:image.width,height:image.height,mime:'image/webp'};
 const client=supabase(),{data,error}=await client.auth.getUser();if(error||data.user?.id!==userId)throw Error('Your account changed. Please try again.');
 const main=await bytes(image.uri),small=await bytes(thumb.uri),digest=await hash(main),id=`${digest.slice(0,8)}-${digest.slice(8,12)}-${digest.slice(12,16)}-${digest.slice(16,20)}-${digest.slice(20,32)}`,path=`${userId}/${recordId}/${id}.webp`,thumbnailPath=`${userId}/${recordId}/${id}.thumb.webp`,storage=client.storage.from(bucket);
 const upload=async(path:string,body:ArrayBuffer)=>{const result=await storage.upload(path,body,{contentType:'image/webp',upsert:false});if(!result.error)return;const saved=await storage.download(path);if(saved.error||!saved.data||await hash(await saved.data.arrayBuffer())!==await hash(body))throw Error('Image upload was not confirmed. Retry the same image.');};
 await upload(path,main);await upload(thumbnailPath,small);
 return {id,path,thumbnailPath,name:(asset.fileName??'Photo').slice(0,200),alt:'',width:image.width,height:image.height,mime:'image/webp'};
}
export function PrivatePhoto({path,alt='',height=150,backdrop,focus=50}:{path:string;alt?:string;height?:number;/** Fills its parent behind other content (a header or tile): no corners, no words while it loads. */backdrop?:boolean;/** Which part shows when it is cropped, percent from the top. */focus?:number}){
 const [uri,setUri]=useState(''),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{let live=true;setUri('');setError(false);if(/^(file:|blob:|data:)/.test(path)){setUri(path);return;}void supabase().storage.from(bucket).createSignedUrl(path,300).then(({data,error})=>{if(live){if(error)setError(true);else setUri(data.signedUrl);}}).catch(()=>{if(live)setError(true);});return()=>{live=false;};},[path,attempt]);
 if(backdrop)return uri&&!error?<Image source={{uri}} accessible={false} contentFit="cover" contentPosition={{left:'50%',top:`${focus}%`}} style={{position:'absolute',top:0,right:0,bottom:0,left:0}} onError={()=>setError(true)}/>:null;
 return error?<MuseButton label="Retry photo" onPress={()=>setAttempt(n=>n+1)}/>:uri?<Image source={{uri}} accessibilityLabel={alt||'Photo'} contentFit="cover" style={{width:'100%',height,borderRadius:12}} onError={()=>setError(true)}/>:error?<MuseButton label="Retry photo" onPress={()=>setAttempt(n=>n+1)}/>:<View style={{height,justifyContent:'center'}}><Text variant="meta" tone="muted">Loading photo…</Text></View>;
}
