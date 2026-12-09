import {JournalReveal} from './JournalReveal';
import {useJournalPalette} from './palette';
import React,{useMemo} from 'react';
import {View,Text as NativeText} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {anchorHighlight,mergeRanges,type Message,type Bookmark,type MessageImage} from '@/lib/journal/model';
import {IconButton} from '@native/components/Controls';
import {Text} from '@native/components/Text';
import {IconTile} from '@native/components/Icon';
import {CssGradient} from '@native/components/CssGradient';
import {SelectionText} from './SelectionText';
import {JournalPhotos} from './JournalPhotos';
import {useTheme} from '@native/theme/ThemeProvider';
import {useInk,withAlpha} from '@native/theme/ink';
import {fonts} from '@native/theme/tokens';
import {mixColor} from '@native/components/MusePrimitives';
type Who={name:string;icon:string;tone:1|2|3|4|5|6|7|8};
type Props={message:Message;who:Who|null;timeZone:string;bookmarks:Bookmark[];journalTone:number;live?:boolean;onActions?:(message:Message)=>void;onReattach?:(image:MessageImage)=>void;onHighlight?:(message:Message,selection:{start:number;end:number;text:string})=>Promise<void>;hideTime?:boolean;focusHighlightId?:string;onFocusTarget?:(view:React.ComponentRef<typeof View>|null)=>void};
/** Thread.tsx and its editorial message CSS. Paragraphs and anchored highlights never alter saved text. */
export const JournalMessage=React.memo(function JournalMessage({message:m,who,timeZone,bookmarks,journalTone,live=false,onActions,onReattach,onHighlight,hideTime=false,focusHighlightId,onFocusTarget}:Props){
 const {theme}=useTheme(),ink=useInk(),c=theme.c,chart=useJournalPalette(),a=chart(journalTone),b=chart(journalTone%8+1),mine=m.role==='user',whoInk=who?chart(who.tone):ink.text;
 const marks=useMemo(()=>mergeRanges(bookmarks.filter(h=>h.messageId===m.id).flatMap(h=>{const r=anchorHighlight(m.body,h);return r?[{...r,id:h.id}]:[];})),[m.id,m.body,bookmarks]);
 const paragraphs: {start:number;text:string}[]=[];const re=/\n{2,}/g;let start=0,match:RegExpExecArray|null;while((match=re.exec(m.body))){paragraphs.push({start,text:m.body.slice(start,match.index)});start=match.index+match[0].length;}paragraphs.push({start,text:m.body.slice(start)});
 const prose=<View style={{gap:mine?12:12.96}}>{paragraphs.map((p,index)=>{const parts:React.ReactNode[]=[];let at=0;for(const mark of marks){const s=Math.max(mark.start-p.start,0),e=Math.min(mark.end-p.start,p.text.length);if(e<=s)continue;if(s>at)parts.push(p.text.slice(at,s));parts.push(<NativeText key={`${mark.ids.join('-')}-${s}`} style={{backgroundColor:withAlpha(c.warm,.3)}}>{p.text.slice(s,e)}</NativeText>);at=e;}if(at<p.text.length)parts.push(p.text.slice(at));const paragraph=<Text key={p.start} selectable style={{fontFamily:mine?fonts.ui:fonts.reading,fontSize:mine?16:17.28,lineHeight:mine?26.88:29.376,color:mine?ink.text:mixColor(whoInk,.22,ink.text)}}>{parts.length?parts:p.text}{live&&index===paragraphs.length-1?'▏':''}</Text>;const rendered=onHighlight&&!live?<SelectionText key={p.start} body={m.body} paragraph={p.text} offset={p.start} colors={[a,b]} style={{fontFamily:mine?fonts.ui:fonts.reading,fontSize:mine?16:17.28,lineHeight:mine?26.88:29.376}} onHighlight={selection=>onHighlight(m,selection)}>{paragraph}</SelectionText>:paragraph;const focused=marks.some(mark=>mark.ids.includes(focusHighlightId??'')&&mark.start>=p.start&&mark.start<p.start+p.text.length);return focused?<View key={p.start} ref={onFocusTarget}>{rendered}</View>:rendered;})}</View>;
 let time='';try{if(m.createdAt&&!hideTime)time=new Date(m.createdAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone});}catch{/* Missing imported times remain missing. */}
 return <JournalReveal accessibilityLiveRegion={live?'polite':undefined} style={{gap:6,width:'100%'}}><View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}}>{mine?<Text style={{minHeight:22,paddingHorizontal:10,paddingTop:2,borderRadius:999,fontFamily:fonts.uiSemibold,fontSize:12,letterSpacing:.72,backgroundColor:withAlpha(a,.18),color:ink.text}}>You</Text>:<><IconTile name={who?.icon??'sparkle'} size={26} tone={who?.tone??5}/><Text style={{fontFamily:fonts.uiSemibold,fontSize:12,color:whoInk}}>{who?.name??'Companion'}</Text></>}{time?<Text style={{fontSize:12,color:withAlpha(ink.muted,.8)}}>{time}</Text>:null}{m.correctedAt?<Text style={{fontSize:12,color:ink.muted}}>· corrected</Text>:null}{onActions?<View style={{marginLeft:'auto'}}><IconButton icon="more" label="Message options" onPress={()=>onActions(m)}/></View>:null}</View>{mine&&m.guideQuestion?<Text tone="muted" style={{fontSize:12}}>✦ {m.guideQuestion}</Text>:null}
 {mine?<CssGradient css={`linear-gradient(135deg,${withAlpha(a,.15)},${withAlpha(b,.07)} 70%),${mixColor(ink.text,.04,c.surface)}`} style={{paddingTop:12,paddingBottom:12,paddingLeft:16,paddingRight:14,borderWidth:1,borderLeftWidth:0,borderColor:mixColor(a,.32,c.border),borderTopLeftRadius:4,borderBottomLeftRadius:4,borderTopRightRadius:16,borderBottomRightRadius:16,overflow:'hidden'}}><LinearGradient colors={[a,b]} style={{position:'absolute',left:0,top:0,bottom:0,width:3}}/>{prose}</CssGradient>:<View style={{paddingTop:2,paddingBottom:2,paddingLeft:16,paddingRight:4}}><LinearGradient colors={[withAlpha(whoInk,.7),'transparent']} style={{position:'absolute',left:2,top:2,bottom:6,width:2,opacity:.6}}/>{prose}</View>}
 {m.images?.length?<JournalPhotos images={m.images} onReattach={onReattach}/>:null}
 </JournalReveal>;
},(a,b)=>a.message===b.message&&a.bookmarks===b.bookmarks&&a.timeZone===b.timeZone&&a.journalTone===b.journalTone&&a.live===b.live&&a.onActions===b.onActions&&a.onReattach===b.onReattach&&a.onHighlight===b.onHighlight&&a.hideTime===b.hideTime&&a.focusHighlightId===b.focusHighlightId&&a.onFocusTarget===b.onFocusTarget&&a.who?.name===b.who?.name&&a.who?.icon===b.who?.icon&&a.who?.tone===b.who?.tone);
