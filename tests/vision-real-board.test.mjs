import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.mjs';

// A vision board made in real life: straightening its photo and the ordinary board it becomes.
const R=load('lib/vision-boards/realBoard'),M=load('lib/vision-boards/model');
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a.x-b.x)<e&&Math.abs(a.y-b.y)<e,JSON.stringify([a,b]));
const quad=[{x:.1,y:.2},{x:.8,y:.1},{x:.9,y:.85},{x:.15,y:.7}];
const id='33333333-3333-3333-3333-333333333333',p=`${id}/${id}/${id}`,asset={path:`${p}.jpg`,thumbnailPath:`${p}.thumb.jpg`,width:2800,height:2100,mime:'image/jpeg'};

test('the board’s corners map exactly onto the flat canvas',()=>{
 const at=R.perspective(quad);
 [[0,0],[1,0],[1,1],[0,1]].forEach(([u,v],i)=>near(at(u,v),quad[i]));
 const same=R.perspective(R.fullPhoto);near(same(.3,.7),{x:.3,y:.7});
});
test('corners stay inside the photo and never cross',()=>{
 near(R.moveCorner(R.fullPhoto,0,{x:-2,y:.1})[0],{x:0,y:.1});
 assert.equal(R.moveCorner(R.fullPhoto,0,{x:1,y:1}),R.fullPhoto);
 assert.ok(R.validCorners(quad));
});
test('turning the photo keeps the corners on the same board',()=>{
 let c=quad;for(let i=0;i<4;i++){c=R.turnCorners(c);assert.ok(R.validCorners(c));}
 c.forEach((x,i)=>near(x,quad[i]));
});
test('straightening keeps only what is inside the corners',()=>{
 // A red board on a blue wall, covering the middle half of the photo.
 const w=40,h=40,src=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)src.set(x>=10&&x<30&&y>=10&&y<30?[255,0,0,255]:[0,0,255,255],(y*w+x)*4);
 const c=[{x:.25,y:.25},{x:.75,y:.25},{x:.75,y:.75},{x:.25,y:.75}],size=R.flatSize(c,{width:w,height:h},2800),out={data:new Uint8ClampedArray(size.width*size.height*4),...size};
 assert.deepEqual(size,{width:20,height:20});
 R.flatten({data:src,width:w,height:h},c,out);
 for(let i=0;i<out.data.length;i+=4)assert.deepEqual([...out.data.slice(i,i+4)],[255,0,0,255]);
});
test('the canvas takes the photo’s proportions within the board limits',()=>{
 assert.deepEqual(R.canvasForPhoto({width:2800,height:2100}),{w:1600,h:1200});
 assert.deepEqual(R.canvasForPhoto({width:900,height:1600}),{w:900,h:1600});
 const wide=R.canvasForPhoto({width:5000,height:500});assert.deepEqual(wide,{w:4000,h:400});
});
test('it saves as an ordinary board: one locked photo filling the canvas',()=>{
 const canvas=R.canvasForPhoto(asset),e=R.realBoardElement('a1',asset,canvas);
 assert.deepEqual(M.parseElements(JSON.parse(JSON.stringify([e]))),[e]);
 assert.equal(R.backdropId([e],canvas),'a1');
 assert.equal(R.backdropId([{...e,locked:undefined}],canvas),undefined,'unlocking makes it an ordinary piece');
 assert.equal(R.backdropId([{...e,w:200,h:200}],canvas),undefined,'a small locked photo is not the board');
});
test('an existing board: pieces stay at the same spots or are cleared, and an earlier photo is replaced',()=>{
 const from={w:1600,h:1200},to={w:1200,h:1600},old=R.realBoardElement('old',asset,from),photo=R.realBoardElement('new',asset,to);
 const heart={id:'h1',kind:'sticker',x:400,y:600,w:180,h:160,rotation:0,sticker:'heart',color:'#ffffff'};
 assert.deepEqual(R.placeRealBoard([old,heart],from,photo,to,true),[photo,{...heart,x:300,y:800}]);
 assert.deepEqual(R.placeRealBoard([old,heart],from,photo,to,false),[photo]);
});
