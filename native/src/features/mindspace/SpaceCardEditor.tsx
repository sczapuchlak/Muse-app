import React,{useState} from 'react';
import {Pressable,TextInput,View} from 'react-native';
import {BLOCK_LIMITS,PREVIEW_MAX,cardDisplays,cardIcons,cardIsEmpty,placeholderFor,presetOf,type CardData,type CardDisplay,type CardField,type CardFieldType} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon,IconTile,type IconName} from '@native/components/Icon';
import {ChoiceMenu,MuseButton,mixColor} from '@native/components/MusePrimitives';
import {MuseSegmented} from '@native/components/MuseSegmented';
import {DateField} from '@native/components/DateField';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {PrivatePhoto} from './media';
import {AppearanceEditor,LookTile,SaveTemplateButton} from './SpaceCardTools';
import {SpaceInformation} from './SpaceInformation';

const fieldTypes:{id:CardFieldType;label:string}[]=[{id:'text',label:'Text'},{id:'longtext',label:'Long text'},{id:'date',label:'Date'},{id:'time',label:'Time'},{id:'number',label:'Number'},{id:'money',label:'Amount'},{id:'url',label:'Link'},{id:'choice',label:'Status'},{id:'checkbox',label:'Checkbox'}];
type Tone=1|2|3|4|5|6|7|8;

/**
 * CardEditor (components/lists/SpaceCards.tsx) in Production's order: the card's mark and kind, a live Preview, the
 * title, Shows as + Icon (CardLook), Appearance, "Right of the title", the fields (name, type, side by side, show in
 * preview, reorder, remove, value), the preview order, then the photo and Save as card template.
 */
export function SpaceCardEditor({data,onChange,onPhoto,busy}:{data:CardData;onChange:(next:CardData)=>void;onPhoto:()=>void;busy:boolean}){
 const {theme}=useTheme(),c=theme.c,p=presetOf(data.preset);
 const [picking,setPicking]=useState(false),[adding,setAdding]=useState({label:'',type:'text' as CardFieldType});
 const preview=data.preview??[],byId=new Map(data.fields.map(f=>[f.id,f]));
 const set=(patch:Partial<CardData>)=>onChange({...data,...patch});
 const setField=(id:string,patch:Partial<CardField>)=>set({fields:data.fields.map(f=>f.id===id?{...f,...patch}:f)});
 const swap=<T,>(xs:T[],i:number,j:number)=>{const x=[...xs];if(j<0||j>=x.length)return x;[x[i],x[j]]=[x[j],x[i]];return x;};
 const togglePreview=(id:string)=>{const next=preview.includes(id)?preview.filter(x=>x!==id):preview.length>=PREVIEW_MAX?preview:[...preview,id];set({preview:next.length?next:undefined});};
 const addField=()=>{const label=adding.label.trim();if(!label||data.fields.length>=BLOCK_LIMITS.fields)return;
  const base=label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'field',id=data.fields.some(f=>f.id===base)?`${base}-${Date.now().toString(36).slice(-4)}`:base;
  set({fields:[...data.fields,{id,label:label.slice(0,BLOCK_LIMITS.fieldLabel),type:adding.type,value:'',...(adding.type==='choice'?{options:['To do','Done']}:{})}]});setAdding({label:'',type:'text'});};
 const icon=data.icon??p.icon;
 const lbl=(t:string,small?:string)=><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>{t}{small?<Text style={{fontSize:11,color:c.muted}}>  {small}</Text>:null}</Text>;
 const input={minHeight:38,paddingHorizontal:10,paddingVertical:8,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceControl,fontFamily:fonts.ui,fontSize:14,color:c.text} as const;
 const mini=(name:IconName,label:string,onPress:()=>void,opts:{on?:boolean;disabled?:boolean;rotate?:number}={})=><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:!!opts.on,disabled:!!opts.disabled}} disabled={opts.disabled} hitSlop={4} onPress={onPress}
  style={({pressed})=>({width:30,height:30,borderRadius:8,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:opts.on?c.selectedBorder:'transparent',backgroundColor:opts.on?mixColor(c.primary,.12):pressed?c.washSecondary:'transparent',opacity:opts.disabled?.35:1})}>
  <View style={opts.rotate?{transform:[{rotate:`${opts.rotate}deg`}]}:undefined}><Icon name={name} size={13} color={opts.on?c.selectedText:c.muted}/></View></Pressable>;

 return <View style={{gap:12}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:10}}>{icon==='none'?null:<LookTile look={data.look} icon={icon} tone={p.tone} size={30}/>}<Text style={{fontFamily:fonts.uiExtraBold,fontSize:10.24,letterSpacing:1.33,textTransform:'uppercase',color:c.muted}}>{data.template?.name||p.label}</Text></View>
  {!cardIsEmpty(data)?<View style={{gap:4}}>{lbl('Preview')}<View pointerEvents="none"><SpaceInformation data={data} onEdit={()=>{}}/></View></View>:null}
  <View style={{gap:4}}>{lbl(p.titleLabel)}<TextInput accessibilityLabel={p.titleLabel} value={data.title} maxLength={BLOCK_LIMITS.title} placeholder={p.titlePlaceholder} placeholderTextColor={c.muted} onChangeText={title=>set({title})} style={input}/></View>
  <View style={{gap:4}}>{lbl('Shows as')}<MuseSegmented label="Shows as" value={data.display??'card'} options={cardDisplays.map(d=>({id:d.id,label:d.label}))} onChange={(d:CardDisplay)=>set({display:d==='card'?undefined:d})}/></View>
  <View style={{gap:6}}>{lbl('Icon')}
   <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Choose a Muse icon" accessibilityState={{expanded:picking}} onPress={()=>setPicking(!picking)} style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:40,paddingHorizontal:8,borderRadius:12,borderWidth:1,borderColor:picking?c.selectedBorder:c.border,backgroundColor:c.surfaceControl}}>
     {icon==='none'?<Text style={{fontFamily:fonts.ui,fontSize:13,color:c.muted}}>None</Text>:<LookTile look={data.look} icon={icon} tone={3} size={26}/>}<Icon name="chevron" size={12} color={c.muted}/></Pressable>
    <TextInput accessibilityLabel="Use an emoji" placeholder="😊 Emoji" placeholderTextColor={c.muted} value={/^[a-z-]+$/.test(icon)?'':icon} maxLength={8} onChangeText={t=>{const e=t.trim();if(e)set({icon:e});}} style={[input,{width:96,textAlign:'center'}]}/>
    <Pressable accessibilityRole="button" accessibilityState={{selected:icon==='none'}} onPress={()=>set({icon:'none'})} hitSlop={6}><Text style={{fontFamily:fonts.uiSemibold,fontSize:13,color:c.link}}>No icon</Text></Pressable>
   </View>
   {picking?<View accessibilityRole="radiogroup" accessibilityLabel="Icons" style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{cardIcons.map((i,k)=><Pressable key={i} accessibilityRole="radio" accessibilityLabel={i} accessibilityState={{selected:icon===i}} onPress={()=>{set({icon:i});setPicking(false);}} style={{padding:4,borderRadius:10,borderWidth:1,borderColor:icon===i?c.selectedBorder:'transparent'}}><IconTile name={i as IconName} size={26} tone={((k%8)+1) as Tone}/></Pressable>)}</View>:null}
  </View>
  <AppearanceEditor look={data.look} onChange={look=>set({look})}/>
  <View style={{gap:4}}>{lbl('Right of the title')}<ChoiceMenu variant="tool" label="Right of the title" value={data.aside??''} options={[{id:'',label:'Nothing'},...data.fields.filter(f=>f.type!=='longtext').map(f=>({id:f.id,label:f.label}))]} onSelect={v=>set({aside:v||undefined})}/></View>

  <View style={{gap:10}}>
   {data.fields.map((f,i)=><View key={f.id} style={{gap:6,padding:10,borderRadius:12,borderWidth:1,borderColor:mixColor(c.border,.7,'transparent'),backgroundColor:c.surfaceSubtle}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:2}}>
     <TextInput accessibilityLabel={`Name of the ${f.label} field`} value={f.label} maxLength={BLOCK_LIMITS.fieldLabel} onChangeText={label=>setField(f.id,{label})} style={{flex:1,minWidth:0,minHeight:32,fontFamily:fonts.uiBold,fontSize:13,color:c.text}}/>
     <ChoiceMenu variant="tool" label={`Type of the ${f.label} field`} value={f.type} options={fieldTypes} onSelect={type=>setField(f.id,{type,value:'',...(type==='choice'&&!f.options?{options:['To do','Done']}:{})})} style={{width:96}}/>
    </View>
    <View style={{flexDirection:'row',alignItems:'center',gap:2,justifyContent:'flex-end'}}>
     {f.type!=='longtext'?mini('columns',`Show ${f.label} side by side`,()=>setField(f.id,{width:f.width==='half'?'full':'half'}),{on:f.width==='half'}):null}
     {mini('eye',`Show ${f.label} in preview`,()=>togglePreview(f.id),{on:preview.includes(f.id)})}
     {mini('arrow',`Move ${f.label} up`,()=>set({fields:swap(data.fields,i,i-1)}),{disabled:i===0,rotate:-90})}
     {mini('arrow',`Move ${f.label} down`,()=>set({fields:swap(data.fields,i,i+1)}),{disabled:i===data.fields.length-1,rotate:90})}
     {mini('close',`Remove the ${f.label} field`,()=>set({fields:data.fields.filter(x=>x.id!==f.id),preview:preview.filter(x=>x!==f.id).length?preview.filter(x=>x!==f.id):undefined}))}
    </View>
    {f.type==='choice'?<TextInput accessibilityLabel={`Choices for ${f.label}`} placeholder="Choices, comma separated" placeholderTextColor={c.muted} value={(f.options??[]).join(', ')} onChangeText={t=>setField(f.id,{options:t.split(',').map(o=>o.trim()).filter(Boolean).slice(0,12)})} style={input}/>:null}
    {f.type==='checkbox'?<Pressable accessibilityRole="checkbox" accessibilityState={{checked:f.value==='true'}} onPress={()=>setField(f.id,{value:f.value==='true'?'':'true'})} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:32}}><View style={{width:18,height:18,borderRadius:4,borderWidth:1.5,borderColor:f.value==='true'?c.primary:mixColor(c.text,.35),backgroundColor:f.value==='true'?c.primary:'transparent',alignItems:'center',justifyContent:'center'}}>{f.value==='true'?<Icon name="check" size={12} color="#fff" strokeWidth={2.6}/>:null}</View><Text style={{fontFamily:fonts.ui,fontSize:14,color:c.text}}>{f.label}</Text></Pressable>
     :f.type==='date'?<DateField label={f.label} hideLabel optional value={f.value||undefined} onChange={d=>setField(f.id,{value:d??''})}/>
     :f.type==='choice'?<ChoiceMenu variant="tool" label={f.label} value={f.value} options={[{id:'',label:'Not set'},...(f.options??[]).map(o=>({id:o,label:o}))]} onSelect={value=>setField(f.id,{value})}/>
     :<TextInput accessibilityLabel={f.label} value={f.value} multiline={f.type==='longtext'} maxLength={f.type==='longtext'?BLOCK_LIMITS.longValue:BLOCK_LIMITS.fieldValue} keyboardType={f.type==='number'||f.type==='money'?'decimal-pad':f.type==='url'?'url':'default'} autoCapitalize={f.type==='url'?'none':'sentences'}
       placeholder={placeholderFor(data.preset,f.id)??(f.type==='money'?'0.00':f.type==='url'?'https://…':f.type==='time'?'09:30':'')} placeholderTextColor={c.muted} onChangeText={value=>setField(f.id,{value})} style={[input,f.type==='longtext'?{minHeight:72,textAlignVertical:'top'}:null]}/>}
   </View>)}
   {data.fields.length<BLOCK_LIMITS.fields?<View style={{gap:6}}>
    <View style={{flexDirection:'row',gap:6}}>
     <TextInput accessibilityLabel="New field name" value={adding.label} maxLength={BLOCK_LIMITS.fieldLabel} placeholder="Add a field (Terminal, Gate, Colour…)" placeholderTextColor={c.muted} onChangeText={label=>setAdding({...adding,label})} onSubmitEditing={addField} style={[input,{flex:1}]}/>
     <ChoiceMenu variant="tool" label="New field type" value={adding.type} options={fieldTypes} onSelect={type=>setAdding({...adding,type})} style={{width:96}}/>
    </View>
    <MuseButton label="Add field" disabled={!adding.label.trim()} onPress={addField} style={{alignSelf:'flex-start'}}/>
   </View>:null}
   <View style={{gap:6}}>
    <Text style={{fontFamily:fonts.ui,fontSize:11.52,color:c.muted}}>▥ pairs a field with its neighbour, side by side · 👁 shows it while collapsed</Text>
    {lbl('Preview',preview.length?'Shown while collapsed, in this order':'Tap the eye on a field to show it while collapsed. Until then, the card picks for you.')}
    {preview.length?<View style={{gap:4}}>{preview.map((id,i)=><View key={id} style={{flexDirection:'row',alignItems:'center',gap:4}}><Text style={{flex:1,fontFamily:fonts.ui,fontSize:13.4,color:c.text}}>{byId.get(id)?.label??id}</Text>
     {mini('arrow',`Move ${byId.get(id)?.label} earlier in the preview`,()=>set({preview:swap(preview,i,i-1)}),{disabled:i===0,rotate:180})}
     {mini('arrow',`Move ${byId.get(id)?.label} later in the preview`,()=>set({preview:swap(preview,i,i+1)}),{disabled:i===preview.length-1})}</View>)}</View>:null}
   </View>
  </View>

  <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8}}>
   {data.image?<><View style={{width:64,borderRadius:10,overflow:'hidden'}}><PrivatePhoto path={data.image.path} height={48}/></View><MuseButton accessibilityLabel="Remove photo" onPress={()=>set({image:undefined})}><Icon name="close" size={13} color={c.text}/><Text style={{fontFamily:fonts.uiMedium,fontSize:12.8,color:c.text}}>Remove photo</Text></MuseButton></>
    :<MuseButton accessibilityLabel="Add a photo" disabled={busy} onPress={onPhoto}><Icon name="photo" size={14} color={c.text}/><Text style={{fontFamily:fonts.uiMedium,fontSize:12.8,color:c.text}}>{busy?'Adding…':'Add a photo'}</Text></MuseButton>}
   <SaveTemplateButton card={data}/>
  </View>
 </View>;
}
