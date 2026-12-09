/** Native selection offsets are UTF-16, like the canonical saved message and Web highlight offsets. */
export function messageSelection(body:string,paragraphStart:number,paragraph:string,start:number,end:number){
 if(![paragraphStart,start,end].every(Number.isInteger)||paragraphStart<0||start<0||end<=start||end>paragraph.length||end-start>4000)return null;
 const from=paragraphStart+start,to=paragraphStart+end,text=paragraph.slice(start,end);
 if(body.slice(from,to)!==text||!text.trim())return null;
 const splitsSurrogate=(i:number)=>i>0&&i<body.length&&body.charCodeAt(i)>=0xdc00&&body.charCodeAt(i)<=0xdfff&&body.charCodeAt(i-1)>=0xd800&&body.charCodeAt(i-1)<=0xdbff;
 if(splitsSurrogate(from)||splitsSurrogate(to))return null;
 return {start:from,end:to,text};
}
