import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import {type BlockData,type BlockKind,type BlockWidth} from '@/lib/lists/blocks';
import {Text} from '@native/components/Text';
import {Icon,IconTile,type IconName} from '@native/components/Icon';
import {mixColor} from '@native/components/MusePrimitives';
import {useTheme} from '@native/theme/ThemeProvider';
import {fonts} from '@native/theme/tokens';
import {LookTile} from './SpaceCardTools';
import {CardFinder,newWidget,widgetKinds} from './SpaceWidgets';

type Tone=1|2|3|4|5|6|7|8;
export type AddChoice={kind:BlockKind;data:BlockData;width:BlockWidth;/** The card a mirror shows. */sourceId?:string};

const basics:{id:string;label:string;detail:string;icon:IconName;tone:Tone;make:()=>AddChoice}[]=[
 {id:'checklist',label:'Checklist',detail:'Boxes to tick',icon:'checklist',tone:2,make:()=>({kind:'checklist',data:{},width:'full'})},
 {id:'note',label:'Note',detail:'Formatted writing',icon:'quill',tone:6,make:()=>({kind:'note',data:{text:''},width:'full'})},
 {id:'images',label:'Photos',detail:'A gallery',icon:'photo',tone:1,make:()=>({kind:'images',data:{images:[]},width:'full'})},
 {id:'link',label:'Link',detail:'A saved page',icon:'link',tone:5,make:()=>({kind:'link',data:{url:''},width:'half'})},
 {id:'heading',label:'Heading',detail:'A title or line',icon:'letter',tone:3,make:()=>({kind:'heading',data:{text:'',style:'title'},width:'full'})},
 {id:'divider',label:'Divider',detail:'A quiet break',icon:'minus',tone:8,make:()=>({kind:'heading',data:{text:'',style:'divider'},width:'full'})},
];

/**
 * ContentPicker (components/lists/SpaceTemplates.tsx), the one content picker every "Add content" opens.
 * Write & collect: the six basics, two across on a phone; widgets and mirrors; then one Cards choice, which opens the
 * card library (starter cards, My Cards, Favorites, Recent) in its own window.
 */
export function SpaceContentPicker({onPick,onCards}:{onPick:(c:AddChoice)=>void;onCards:()=>void}){
 const {theme}=useTheme(),c=theme.c;
 const [view,setView]=useState<'main'|'mirror'>('main');
 const label=(t:string,extra?:React.ReactNode)=><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:4,marginHorizontal:2}}><Text style={{fontFamily:fonts.ui,fontSize:12.48,color:c.muted}}>{t}</Text>{extra}</View>;
 const tile=(key:string,icon:IconName,tone:Tone,title:string,detail:string,onPress:()=>void)=><Pressable key={key} accessibilityRole="button" accessibilityLabel={`${title}: ${detail}`} onPress={onPress}
  style={({pressed})=>({width:'48.5%',flexDirection:'row',alignItems:'center',gap:9,minHeight:44,paddingVertical:6,paddingHorizontal:8,borderRadius:12,backgroundColor:pressed?c.washSecondary:'transparent'})}>
  <LookTile icon={icon} size={26} tone={tone}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontFamily:fonts.uiBold,fontSize:13.12,color:c.text}}>{title}</Text><Text numberOfLines={1} style={{fontFamily:fonts.uiMedium,fontSize:10.88,color:c.muted}}>{detail}</Text></View></Pressable>;
 const grid=(children:React.ReactNode)=><View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:4}}>{children}</View>;
 const action=(key:string,icon:IconName,tone:Tone,title:string,detail:string,onPress:()=>void,primary?:boolean,chevron?:boolean)=><Pressable key={key} accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,minHeight:56,paddingVertical:8,paddingLeft:8,paddingRight:12,borderRadius:14,borderWidth:1,borderColor:pressed?c.selectedBorder:primary?mixColor(c.primary,.45,c.border):c.border,backgroundColor:pressed?c.washSecondary:primary?mixColor(c.primary,.09,'transparent'):'transparent'})}>
  <IconTile name={icon} size={34} tone={tone}/><View style={{flex:1,minWidth:0}}><Text style={{fontFamily:fonts.uiBold,fontSize:14.4,color:c.text}}>{title}</Text><Text numberOfLines={1} style={{fontFamily:fonts.ui,fontSize:11.84,color:c.muted}}>{detail}</Text></View>
  {chevron?<View style={{transform:[{rotate:'-90deg'}]}}><Icon name="chevron" size={14} color={c.muted}/></View>:null}</Pressable>;

 if(view!=='main')return <View style={{gap:6}}>
  <Pressable accessibilityRole="button" accessibilityLabel="Back to Add content" onPress={()=>setView('main')} hitSlop={8} style={{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',minHeight:32}}><View style={{transform:[{rotate:'180deg'}]}}><Icon name="arrow" size={13} color={c.link}/></View><Text style={{fontFamily:fonts.uiBold,fontSize:13.6,color:c.link}}>Add content</Text></Pressable>
  {label('The same card here too: edit either and both change.')}<CardFinder onPick={id=>onPick({kind:'mirror',data:{},width:'half',sourceId:id})}/>
 </View>;
 return <View style={{gap:6}}>
  {label('Write & collect')}
  {grid(basics.map(b=>tile(b.id,b.icon,b.tone,b.label,b.detail,()=>onPick(b.make()))))}
  {label('Widgets')}
  {grid(<>{widgetKinds.map(w=>tile(w.type,w.icon,w.tone as Tone,w.label,w.detail,()=>onPick({kind:'widget',data:newWidget(w.type),width:w.type==='budget'||w.type==='countdown'||w.type==='connect'?'half':'full'})))}{tile('mirror','link',4,'Mirror a card','Show a card from anywhere',()=>setView('mirror'))}</>)}
  {label('Information cards')}
  {action('cards','layers',5,'Cards','Starter cards, My Cards, favorites and recent.',onCards,true,true)}
 </View>;
}
