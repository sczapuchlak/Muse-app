import React,{useState} from 'react';
import {Linking,Pressable,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Path,Rect} from 'react-native-svg';
import {cardIsEmpty,clock,dayLabel,fieldValue,money,nextDay,nightsBetween,placeBlocks,presetOf,previewFields,safeHref,siteName,type CardData,type CardField,type CardPart} from '@/lib/lists/blocks';
import {Icon} from '@native/components/Icon';
import {IconButton} from '@native/components/Controls';
import {mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {CardPartsView} from './SpaceCardParts';
import {openEnvision} from '@native/features/envision/openEnvision';
import {PrivatePhoto} from './media';
import {CardText,LookFrame,LookTile,PaintLayer} from './SpaceCardTools';

/** Tags are stored as one comma-separated value, so older apps still read them as text. */
export const tagsOf=(v:string)=>v.split(',').map(t=>t.trim()).filter(Boolean);
/** A status or tag chip in the colour the person gave it, else the theme's status colours (.muse-space-status). */
export function StatusChip({f,value}:{f?:Pick<CardField,'colors'>;value:string}){
 const {theme:{c}}=useTheme(),paint=f?.colors?.[value],k=value.toLowerCase().replace(/\s+/g,'-');
 const tint=['bought','done','given','booked'].includes(k)?mixColor(c.chart5??c.primary,.24,c.surfaceControl):['ordered','wrapped','in-progress'].includes(k)?mixColor(c.chart2??c.secondary,.22,c.surfaceControl):['to-buy','to-do'].includes(k)?mixColor(c.chart1??c.primary,.2,c.surfaceControl):c.surfaceControl;
 return <View style={{paddingVertical:2,paddingHorizontal:9,borderRadius:999,overflow:'hidden',backgroundColor:tint,alignSelf:'flex-start'}}>{paint?<PaintLayer paint={paint} radius={999}/>:null}<CardText style={{fontFamily:fonts.uiBold,fontSize:11.5,lineHeight:16,...(paint?{color:'#fff',textShadowColor:'rgba(0,0,0,.35)',textShadowRadius:2,textShadowOffset:{width:0,height:1}}:{})}}>{value}</CardText></View>;
}
/** How a field reads in one line (previews, rows, the header's right side). */
const plainValue=(f:CardField)=>{const v=f.value.trim();return f.type==='checkbox'?`✓ ${f.label}`:f.type==='date'?dayLabel(v):f.type==='time'?clock(v):f.type==='money'?money(v):f.type==='url'?(safeHref(v)?siteName(safeHref(v)!):v):f.type==='rating'?'★'.repeat(Math.max(0,Math.min(5,Math.round(Number(v)||0)))):f.type==='tags'?tagsOf(v).join(', '):v;};
/** SpaceCards Value: every field type, with links that open only real web, phone, mail and map addresses. */
function Value({f}:{f:CardField}){
 const {theme:{c}}=useTheme(),v=f.value.trim(),body={fontFamily:fonts.ui,fontSize:14.08,lineHeight:19} as const;
 const link=(text:string,href:string)=><CardText accessibilityRole="link" onPress={()=>void Linking.openURL(href)} style={[body,{color:c.link}]}>{text}</CardText>;
 if(f.type==='checkbox')return <View style={{flexDirection:'row',alignItems:'center',gap:4}}><Icon name="check" size={11} color={c.chart5??c.primary}/><CardText style={body}>Yes</CardText></View>;
 if(f.type==='choice')return <View style={{marginTop:2}}><StatusChip f={f} value={v}/></View>;
 if(f.type==='tags')return <View style={{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:2}}>{tagsOf(v).map(t=><StatusChip key={t} f={f} value={t}/>)}</View>;
 if(f.type==='rating'){const n=Math.max(0,Math.min(5,Math.round(Number(v)||0)));return <CardText accessibilityLabel={`${n} of 5`} style={{fontSize:15,lineHeight:20,letterSpacing:1.2,color:c.primary}}>{'★'.repeat(n)}<CardText style={{color:mixColor(c.cardMuted,.35)}}>{'★'.repeat(5-n)}</CardText></CardText>;}
 if(f.type==='url'){const href=safeHref(v);return href?link(`${siteName(href)} ↗`,href):<CardText style={body}>{v}</CardText>;}
 if(f.type==='aspiration')return f.ref?<CardText accessibilityRole="link" onPress={()=>openEnvision(`/envision?view=aspirations&open=${f.ref}`)} style={[body,{color:c.link}]}>{v}</CardText>:<CardText style={body}>{v}</CardText>;
 if(f.type==='location')return <View><CardText selectable style={body}>{v}</CardText>{link('Open in Maps ↗',`https://maps.apple.com/?q=${encodeURIComponent(v)}`)}</View>;
 if(f.type==='phone'&&/\d/.test(v))return link(v,`tel:${v.replace(/[^\d+]/g,'')}`);
 if(f.type==='email'&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))return link(v,`mailto:${v}`);
 return <CardText selectable style={body}>{plainValue(f)}</CardText>;
}

/**
 * One information card (components/lists/SpaceCards.tsx): the card's shape (a route reads like a boarding pass, a stay
 * shows its nights, a measurement is drawn), then anything the shape doesn't place as labelled details, long notes, and
 * its body parts. Shown full, collapsible (header and preview) or as one compact row; all three are the same record.
 */
export function SpaceInformation({data,onEdit,accent:given,menu,number,bare,onParts}:{data:CardData;/** Inside another frame already: no border of its own. */bare?:boolean;/** On the owner's page: tick and compare lists without opening the editor. */onParts?:(update:(parts:CardPart[])=>CardPart[])=>void;onEdit:()=>void;accent?:string;/** the block's ⋯ menu (BlockShell); without it the ⋯ opens the editor */menu?:React.ReactNode;/** Places are numbered in order. */number?:number}){
 const {theme}=useTheme(),c=theme.c,accent=given??c.primary,p=presetOf(data.preset),[open,setOpen]=useState(false),icon=data.icon??p.icon,kicker=data.template?.name||(p.label==='Custom card'&&data.title?'':p.label),art=icon==='none'?p.icon:icon;
 // .muse-space-card-ghost: 1.5px dashed in the space accent at 35%, min 74px, mark + bold title + detail, a muted plus.
 if(cardIsEmpty(data))return <View style={{justifyContent:'center'}}><Pressable accessibilityRole="button" accessibilityLabel={`Add ${data.template?data.template.name:p.add.toLowerCase()} details`} onPress={onEdit} style={({pressed})=>({minHeight:74,borderWidth:1.5,borderStyle:pressed?'solid':'dashed',borderColor:mixColor(accent,.35,c.border),borderRadius:16,paddingVertical:12,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:pressed?mixColor(accent,.07,'transparent'):'transparent'})}><LookTile icon={art} size={36} tone={p.tone}/><View style={{flex:1,minWidth:0}}><CardText style={{fontFamily:fonts.uiBold,fontSize:14.4,lineHeight:20}}>Add {data.template?data.template.name:p.add.toLowerCase()} details</CardText><CardText tone="muted" style={{fontSize:12.2,lineHeight:17}}>{data.template?'From your template':p.detail}</CardText></View>{menu?<View style={{width:28}}/>:<Icon name="plus" size={16} color={c.muted}/>}</Pressable>{menu?<View style={{position:'absolute',right:12}}>{menu}</View>:null}</View>;
 // Only offer to expand when something is actually hidden while collapsed.
 const bits=previewFields(data),shownIds=new Set([...bits.map(b=>b.id),...(data.aside?[data.aside]:[])]);
 const hasMore=!!data.image||!!data.parts?.length||data.fields.some(f=>f.value.trim()&&!shownIds.has(f.id)&&!(shownIds.has('route')&&(f.id==='from'||f.id==='to')));
 const mode=data.display??'card',closed=mode!=='card'&&!open,toggle=mode!=='card'&&hasMore?()=>setOpen(!open):undefined;
 const asideField=data.aside?data.fields.find(f=>f.id===data.aside&&f.value.trim()):undefined;
 const aside=asideField?asideField.type==='choice'?<StatusChip f={asideField} value={asideField.value.trim()}/>:<CardText numberOfLines={1} tone="muted" accessibilityLabel={`${asideField.label}: ${plainValue(asideField)}`} style={{fontSize:12.8,maxWidth:120}}>{plainValue(asideField)}</CardText>:null;
 const previewLine=bits.filter(b=>b.id!==data.aside).map(b=>b.field?plainValue(b.field):b.text).filter(Boolean).join(' · ');
 const chev=toggle?<View style={{width:24,height:24,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:c.surfaceControl,transform:[{rotate:open?'180deg':'0deg'}]}}><Icon name="chevron" size={13} color={c.muted}/></View>:null;
 const editorial=data.look?.title==='editorial';

 if(mode==='row'&&closed)return <LookFrame look={data.look} radius={14} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:56,paddingVertical:8,paddingHorizontal:10}}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:false}} accessibilityLabel={`${data.title||kicker}. ${toggle?'Show details':'Edit'}`} onPress={toggle??onEdit} style={{flex:1,flexDirection:'row',alignItems:'center',gap:10}}>
   {icon==='none'?null:<LookTile look={data.look} icon={icon} tone={p.tone} size={30}/>}
   <View style={{flex:1,minWidth:0,gap:1}}><CardText numberOfLines={1} style={{fontFamily:editorial?fonts.editorialItalic:fonts.uiSemibold,fontSize:editorial?19:15.5,lineHeight:editorial?24:20}}>{data.title||kicker}</CardText>{previewLine?<CardText numberOfLines={2} style={{fontSize:13.4,lineHeight:18}}>{previewLine}</CardText>:null}</View>
   {aside}{chev}
  </Pressable>{menu}</LookFrame>;

 // The header field (right of the title) is shown once, there; the card body skips it.
 const used=new Set<string>(data.aside?[data.aside]:[]),v=(id:string)=>id===data.aside?'':fieldValue(data,id),take=(...ids:string[])=>{ids.forEach(i=>used.add(i));return ids.map(v);};
 const cap=(t:string)=><CardText tone="muted" style={{fontFamily:fonts.uiExtraBold,fontSize:9.6,lineHeight:13,letterSpacing:1.15,textTransform:'uppercase'}}>{t}</CardText>;
 const place=(t:string)=><View style={{flexDirection:'row',alignItems:'flex-start',gap:5}}><View style={{marginTop:2}}><Icon name="map-pin" size={13} color={accent}/></View><CardText selectable tone="muted" style={{flex:1,fontSize:13.1,lineHeight:18}}>{t}</CardText></View>;
 let body:React.ReactNode=null;
 if(!closed){
  if(p.shape==='route'){const [from,fromPlace,to,toPlace,date,departs,arrives,carrier]=take('from','fromPlace','to','toPlace','date','departs','arrives','carrier'),end=(a:string,b:string,right?:boolean)=><View style={{maxWidth:'40%',alignItems:right?'flex-end':'flex-start'}}><CardText style={{fontFamily:fonts.uiBold,fontSize:23.2,lineHeight:26,letterSpacing:.93}}>{a||'—'}</CardText>{b?<CardText tone="muted" style={{fontSize:12.5,lineHeight:17,textAlign:right?'right':'left'}}>{b}</CardText>:null}</View>;
   if(from||to||date||departs||arrives||carrier)body=<View style={{gap:6}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:10}}>{end(from,fromPlace)}<View style={{flex:1,flexDirection:'row',alignItems:'center',gap:6}}><View style={{flex:1,borderTopWidth:1.5,borderStyle:'dashed',borderColor:mixColor(accent,.55)}}/><Icon name={data.preset==='flight'?'plane':'arrow'} size={15} color={accent}/><LinearGradient colors={[accent,mixColor(accent,0)]} start={{x:0,y:0}} end={{x:1,y:0}} style={{flex:1,height:1.5}}/></View>{end(to,toPlace,true)}</View>
    {date||departs||arrives?<CardText style={{fontSize:15.2,lineHeight:21}}>{[date?dayLabel(date):'',departs||arrives?`${clock(departs)}${arrives?` — ${clock(arrives)}${nextDay(departs,arrives)?' +1':''}`:''}`:''].filter(Boolean).join('  •  ')}</CardText>:null}
    {carrier?<CardText tone="muted" style={{fontFamily:fonts.uiExtraBold,fontSize:10.9,letterSpacing:1.4,textTransform:'uppercase'}}>{carrier}</CardText>:null}</View>;}
  else if(p.shape==='stay'){const [address]=take('address'),checkin=fieldValue(data,'checkin'),checkout=fieldValue(data,'checkout'),n=nightsBetween(checkin,checkout);used.add('checkin');used.add('checkout');
   const side=(label:string,d:string,right?:boolean)=><View style={{alignItems:right?'flex-end':'flex-start'}}>{cap(label)}<CardText style={{fontFamily:fonts.uiBold,fontSize:16.8,lineHeight:21}}>{d?dayLabel(d,{weekday:'short'}):'—'}</CardText><CardText tone="muted" style={{fontSize:13.1,lineHeight:17}}>{d?dayLabel(d,{month:'short',day:'numeric'}):''}</CardText></View>;
   if(address||checkin||checkout)body=<View style={{gap:8}}>{address?place(address):null}{checkin||checkout?<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:10,paddingHorizontal:12,borderRadius:12,backgroundColor:mixColor(c.chart4??c.secondary,.09)}}>{side('Check-in',checkin)}
    <View accessibilityLabel={n>0?`${n} night${n===1?'':'s'}`:undefined} style={{flex:1,alignItems:'center',gap:3}}>{n>0?<><View style={{flexDirection:'row',gap:3}}>{Array.from({length:Math.min(n,7)},(_,i)=><Svg key={i} width={11} height={11} viewBox="0 0 11 11"><Path d="M8.6 7.9A4.4 4.4 0 0 1 3.4 1.8a4.6 4.6 0 1 0 5.2 6.1Z" fill={c.chart4??c.secondary}/></Svg>)}</View>{cap(`${n} night${n===1?'':'s'}`)}</>:null}</View>{side('Check-out',checkout,true)}</View>:null}</View>;}
  else if(p.shape==='measure'){const dims=take('width','height','depth'),tone=c.chart7??c.chart1??c.secondary;if(dims.some(Boolean))body=<View style={{flexDirection:'row',alignItems:'center',gap:14}}><Svg width={96} height={64} viewBox="0 0 120 80"><Rect x={22} y={12} width={80} height={50} rx={3} stroke={tone} strokeWidth={1.4} fill={mixColor(tone,.1)}/><Path d="M22 72h80M22 69v6M102 69v6M10 12v50M7 12h6M7 62h6" stroke={tone} strokeWidth={1.4} strokeLinecap="round"/></Svg><View style={{gap:4}}>{dims.map((d,i)=>d?<View key={i} style={{flexDirection:'row',alignItems:'baseline',gap:8}}><CardText tone="muted" style={{width:18,fontFamily:fonts.uiExtraBold,fontSize:10.6}}>{['W','H','D'][i]}</CardText><CardText style={{fontFamily:fonts.uiSemibold,fontSize:16.8,lineHeight:21}}>{d}</CardText></View>:null)}</View></View>;}
  else if(p.shape==='event'){const [date,time,address]=take('date','time','address');if(date||time||address)body=<View style={{flexDirection:'row',gap:12,alignItems:'center'}}>{date?<View style={{width:54,borderRadius:12,overflow:'hidden',alignItems:'center',paddingBottom:4,borderWidth:1,borderColor:c.border,backgroundColor:c.surface}}><LinearGradient colors={[c.chart3??c.primary,c.chart4??c.secondary]} start={{x:0,y:0}} end={{x:1,y:0}} style={{alignSelf:'stretch',alignItems:'center',paddingVertical:2}}><CardText style={{fontFamily:fonts.uiExtraBold,fontSize:9.6,letterSpacing:1.15,textTransform:'uppercase',color:'#fff'}}>{dayLabel(date,{month:'short'})}</CardText></LinearGradient><CardText style={{fontFamily:fonts.uiBold,fontSize:22.4,lineHeight:26}}>{dayLabel(date,{day:'numeric'})}</CardText>{cap(dayLabel(date,{weekday:'short'}))}</View>:null}<View style={{gap:3,flex:1}}>{time?<CardText style={{fontFamily:fonts.uiBold,fontSize:16}}>{clock(time)}</CardText>:null}{address?place(address):null}</View></View>;}
  else if(p.shape==='place'){const [about,address]=take('about','address');if(about||address)body=<View style={{gap:6}}>{about?<CardText style={{fontSize:14.4,lineHeight:21.6}}>{about}</CardText>:null}{address?place(address):null}</View>;}
  else if(p.shape==='item'){const [price,status]=take('price','status');if(price||status)body=<View style={{flexDirection:'row',alignItems:'center',gap:10}}>{price?<CardText style={{fontFamily:fonts.uiBold,fontSize:20.8,lineHeight:26}}>{money(price)}</CardText>:null}{status?<StatusChip f={data.fields.find(f=>f.id==='status')} value={status}/>:null}</View>;}
 }
 const cost=data.aside||closed?undefined:data.fields.find(f=>f.type==='money'&&!used.has(f.id)&&f.value.trim()&&(f.id==='cost'||f.id==='price'));if(cost)used.add(cost.id);
 const notes=data.fields.filter(f=>f.type==='longtext'&&!used.has(f.id)&&f.value.trim());notes.forEach(f=>used.add(f.id));
 const rest=data.fields.filter(f=>!used.has(f.id)&&f.value.trim());
 // A titled card with nothing filled in yet names what it's waiting for.
 const waiting=!body&&!rest.length&&!notes.length&&!data.image&&!data.parts?.length?data.fields.filter(f=>!f.value.trim()).slice(0,4):[];
 const laidOut=rest.some(f=>f.width),cells=laidOut?placeBlocks(rest.map(f=>({...f,width:f.width==='half'?'half' as const:'full' as const}))):rest.map(f=>({...f,span:(f.value.length>26||f.type==='location'||f.type==='tags'?2:1) as 1|2}));
 const pin=number!==undefined?<View style={{width:28,height:28,borderTopLeftRadius:14,borderTopRightRadius:14,borderBottomRightRadius:14,borderBottomLeftRadius:4,transform:[{rotate:'-45deg'}],alignItems:'center',justifyContent:'center',backgroundColor:accent}}><CardText style={{transform:[{rotate:'45deg'}],fontFamily:fonts.uiBold,fontSize:13,color:'#fff'}}>{number}</CardText></View>:null;
 const big=data.head==='large'&&!!data.title;
 const Frame=bare?BareFrame:LookFrame;
 return <Frame look={data.look}>
  {data.image&&!closed?<View><PrivatePhoto path={data.image.path} alt={data.image.caption??data.title} height={168}/>{pin?<View style={{position:'absolute',left:10,bottom:10}}>{pin}</View>:null}</View>:null}
  <View style={{padding:12,gap:8}}>
   <View style={{flexDirection:'row',gap:9,alignItems:'center'}}>
    {pin&&!data.image?pin:data.head==='plain'||icon==='none'?null:<LookTile look={data.look} icon={icon} tone={p.tone} size={30}/>}
    <Pressable accessibilityRole="button" accessibilityState={toggle?{expanded:open}:undefined} accessibilityLabel={toggle?`${data.title||kicker}. ${open?'Hide details':'Show details'}`:`Edit ${data.title||kicker}`} onPress={toggle??onEdit} style={{flex:1,minWidth:0}}>
     {big||!kicker?null:<CardText tone="cardMuted" style={{fontFamily:fonts.uiBold,fontSize:10.9,lineHeight:15,letterSpacing:1,textTransform:'uppercase'}}>{kicker}</CardText>}
     {/* With no kind above it, the name is the header, in the lettering every other tile uses. */}
     {data.title&&!kicker&&!big&&!editorial?<CardText style={{fontFamily:fonts.uiBold,fontSize:12.8,lineHeight:19.2,letterSpacing:1.15,textTransform:'uppercase'}}>{data.title}</CardText>:data.title?<CardText style={{fontFamily:big||editorial?fonts.editorialItalic:fonts.editorialBold,fontSize:big?22:editorial?20.8:17.28,lineHeight:big?26.4:editorial?25:21.6}}>{data.title}</CardText>:null}
    </Pressable>
    {aside}{cost?<View style={{paddingVertical:3,paddingHorizontal:10,borderRadius:999,backgroundColor:mixColor(c.chart5??c.primary,.18,c.surfaceControl)}}><CardText style={{fontFamily:fonts.uiBold,fontSize:12.5}}>{money(cost.value)}</CardText></View>:null}
    {toggle?<Pressable accessibilityRole="button" accessibilityLabel={open?'Hide details':'Show details'} hitSlop={8} onPress={toggle}>{chev}</Pressable>:null}
    {menu??<IconButton icon="more" label={`Edit card ${data.title||p.label}`} onPress={onEdit}/>}
   </View>
   {closed?previewLine?<Pressable accessibilityRole="button" onPress={toggle??onEdit}><CardText style={{fontSize:13.9,lineHeight:19}}>{previewLine}</CardText></Pressable>:null:<>
    {body}
    {p.shape==='route'&&(rest.length||notes.length)?<View style={{marginVertical:4,marginHorizontal:-12,borderTopWidth:1.5,borderStyle:'dashed',borderColor:c.divider}}><View style={{position:'absolute',left:-8,top:-8,width:14,height:14,borderRadius:7,borderWidth:1,borderColor:c.border,backgroundColor:c.surface}}/><View style={{position:'absolute',right:-8,top:-8,width:14,height:14,borderRadius:7,borderWidth:1,borderColor:c.border,backgroundColor:c.surface}}/></View>:null}
    {waiting.length?<Pressable accessibilityRole="button" onPress={onEdit} style={({pressed})=>({flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,paddingVertical:8,paddingHorizontal:10,borderWidth:1,borderStyle:'dashed',borderColor:pressed?c.selectedBorder:c.border,borderRadius:12})}><Icon name="plus" size={12} color={c.muted}/><CardText tone="muted" style={{fontSize:12.8,lineHeight:18,flexShrink:1}}>Add {waiting.map(f=>f.label.toLowerCase()).join(', ')}</CardText></Pressable>:null}
    {cells.length?<View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:9}}>{cells.map(f=><View key={f.id} style={{width:f.span===2?'100%':'48%',gap:1}}><CardText tone="cardMuted" style={{fontFamily:fonts.uiExtraBold,fontSize:9.92,lineHeight:14,letterSpacing:1.19,textTransform:'uppercase'}}>{f.label}</CardText><Value f={f}/></View>)}</View>:null}
    {notes.map(f=><View key={f.id} style={{gap:2}}><CardText tone="cardMuted" style={{fontFamily:fonts.uiExtraBold,fontSize:9.92,letterSpacing:1.19,textTransform:'uppercase'}}>{f.label}</CardText><CardText selectable style={{fontSize:14.08,lineHeight:21.1}}>{f.value}</CardText></View>)}
    {data.parts?.length?<CardPartsView parts={data.parts} accent={accent} onParts={onParts}/>:null}
   </>}
  </View>
 </Frame>;
}
const BareFrame=({children}:{look?:CardData['look'];children:React.ReactNode})=><View style={{marginHorizontal:-12}}>{children}</View>;
