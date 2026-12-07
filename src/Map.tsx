import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { CAPITAL, SIZE, world, tileById, visibleTiles, influence, distance, type State, type Tile } from './game';
export type MapCommand = { action: 'home' | 'scout' | 'in' | 'out' | 'selection'; sequence: number };
const R = 36, DX = Math.sqrt(3)*R, DY = R*1.5, PAD = 100;
const position = (t: Tile) => ({ x: PAD + DX*(t.q+t.r/2), y: PAD+DY*t.r });
function hexAt(x: number, y: number) {
  const q=((x-PAD)*Math.sqrt(3)/3-(y-PAD)/3)/R, r=(y-PAD)*2/3/R;
  let rx=Math.round(q), rz=Math.round(r); const ry=Math.round(-q-r);
  const dx=Math.abs(rx-q), dz=Math.abs(rz-r), dy=Math.abs(ry+q+r);
  if(dx>dy && dx>dz) rx=-ry-rz; else if(dz>dy) rz=-rx-ry;
  return `${rx},${rz}`;
}
const polygon = (x: number,y: number,r=R) => Array.from({length:6},(_,i)=>new Phaser.Math.Vector2(x+Math.cos((i*60-30)*Math.PI/180)*r,y+Math.sin((i*60-30)*Math.PI/180)*r));
export function WorldMap({state,selected,onSelect,onManage,command,disabled}: {state:State;selected:string;onSelect:(id:string)=>void;onManage:()=>void;command:MapCommand;disabled:boolean}) {
  const host=useRef<HTMLDivElement>(null), scene=useRef<Frontier|null>(null);
  const latest=useRef({state,selected,onSelect,onManage,disabled}); latest.current={state,selected,onSelect,onManage,disabled};
  class Frontier extends Phaser.Scene {
    ink!:Phaser.GameObjects.Graphics;
    labels:Phaser.GameObjects.Text[]=[];
    dragStart={x:0,y:0,scrollX:0,scrollY:0}; dragging=false; lastSeed=-1; dirty=true;
    create() {
      scene.current=this; this.ink=this.add.graphics();
      this.cameras.main.setBounds(0,0,DX*SIZE*1.5+PAD*2,DY*SIZE+PAD*2);
      this.cameras.main.setZoom(1); this.focus(CAPITAL); this.paint();
      this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{ if(latest.current.disabled)return; this.dragging=true; this.dragStart={x:p.x,y:p.y,scrollX:this.cameras.main.scrollX,scrollY:this.cameras.main.scrollY}; });
      this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{ if(!this.dragging || latest.current.disabled)return; const c=this.cameras.main; c.setScroll(this.dragStart.scrollX-(p.x-this.dragStart.x)/c.zoom,this.dragStart.scrollY-(p.y-this.dragStart.y)/c.zoom); this.dirty=true; });
      this.input.on('pointerup',(p:Phaser.Input.Pointer)=>{const was=this.dragging;this.dragging=false;if(!was || latest.current.disabled)return;if(Math.hypot(p.x-this.dragStart.x,p.y-this.dragStart.y)>7)return;const pos=this.cameras.main.getWorldPoint(p.x,p.y);const id=hexAt(pos.x,pos.y);if(tileById(id,latest.current.state)){latest.current.onSelect(id);if(id===CAPITAL)latest.current.onManage();}});
      this.input.on('gameout',()=>{this.dragging=false;});
      this.input.on('wheel',(_p:Phaser.Input.Pointer,_o:unknown,_dx:number,dy:number)=>{if(!latest.current.disabled)this.zoom(dy>0?-.15:.15);});
      this.scale.on('resize',()=>{this.dirty=true;});
    }
    focus(id:string) {const t=tileById(id,latest.current.state);if(t){const p=position(t);this.cameras.main.centerOn(p.x,p.y);this.dirty=true;}}
    zoom(delta:number) {const c=this.cameras.main; const p=c.getWorldPoint(c.width/2,c.height/2);c.setZoom(Phaser.Math.Clamp(c.zoom+delta,.35,1.8));c.centerOn(p.x,p.y);this.dirty=true;}
    update(){if(this.dirty){this.dirty=false;this.paint();}}
    paint() {
      const {state:s,selected}=latest.current;
      if(this.lastSeed!==s.seed){this.lastSeed=s.seed;this.focus(CAPITAL);}
      const g=this.ink,c=this.cameras.main;g.clear();for(const l of this.labels)l.destroy();this.labels=[];
      const visible=visibleTiles(s),explored=new Set(s.explored);
      const width=c.width/c.zoom,height=c.height/c.zoom;
      // Camera scroll is measured before zoom; convert screen corners explicitly.
      const top=c.getWorldPoint(0,0),bottom=c.getWorldPoint(c.width,c.height);
      const left=Math.min(top.x,bottom.x)-R*2,right=left+width+R*4,up=Math.min(top.y,bottom.y)-R*2,down=up+height+R*4;
      const text=(x:number,y:number,label:string,color='#ded0ab')=>{this.labels.push(this.add.text(x,y,label,{fontFamily:'Barlow, sans-serif',fontSize:'12px',color,backgroundColor:'#15201d',padding:{x:5,y:3}}).setOrigin(.5));};
      for(const t of world(s)) {
        const {x,y}=position(t);if(x<left||x>right||y<up||y>down)continue;
        const known=explored.has(t.id),live=visible.has(t.id);
        if(!known){g.fillStyle(0x101b1b);g.fillPoints(polygon(x,y),true);g.lineStyle(1,0x273733,.45);g.strokePoints(polygon(x,y),true);}
        else {
          const owned=influence(s,t);
          g.fillStyle(t.terrain==='water'?0x23454a:t.terrain==='ridge'?0x454c3f:t.terrain==='ruins'?0x43443b:0x343e30);g.fillPoints(polygon(x,y),true);
          g.lineStyle(1,0x6b7861,.4);g.strokePoints(polygon(x,y),true);
          if(owned||t.rival){g.fillStyle(owned?0xd3ae61:0xb56a59,.14);g.fillPoints(polygon(x,y),true);g.lineStyle(1.5,owned?0xc5a969:0xb16c5a,.7);g.strokePoints(polygon(x,y,R-1),true);}
          if(t.terrain==='ridge'){g.fillStyle(0x79816a);g.fillTriangle(x-19,y+12,x-4,y-20,x+8,y+12);g.fillStyle(0x222e27);g.fillTriangle(x-4,y-20,x+8,y+12,x+18,y+12);}
          if(t.terrain==='water'){g.lineStyle(1,0x8aafaa,.4);for(let k=-1;k<=1;k++)g.lineBetween(x-13,y+k*8,x+13,y+k*8);}
          if(t.resource){const col=t.resource==='materials'?0xcfb078:t.resource==='supplies'?0x91c6bf:0xa7abd7;g.fillStyle(0x17201d);g.fillCircle(x,y,12);g.lineStyle(1,col);g.strokeCircle(x,y,12);if(t.resource==='materials'){g.fillStyle(col);g.fillRect(x-5,y-5,10,10);}else if(t.resource==='supplies'){g.fillStyle(col);g.fillTriangle(x,y-8,x-5,y+4,x+5,y+4);g.fillCircle(x,y+3,5);}else{g.lineStyle(2,col);g.strokeRect(x-5,y-5,10,10);}}
          if(t.id===CAPITAL||s.outposts.includes(t.id)||t.name&&t.rival){const n=t.id===CAPITAL?3:2;for(let i=0;i<n;i++){const bx=x-16+i*13,by=y+7;g.fillStyle(0x73715a);g.fillRect(bx,by-18,11,18);g.fillStyle(0x343a2d);g.fillTriangle(bx-2,by-18,bx+5,by-27,bx+13,by-18);g.fillStyle(0xe7b55e);g.fillRect(bx+4,by-12,3,4);}if(c.zoom>.55)text(x,y+25,t.id===CAPITAL?'IRONHAVEN · VILLAGE':t.name||'OUTPOST');}
          if(s.extractors.includes(t.id)){g.fillStyle(0xb9d48e);g.fillCircle(x+17,y-15,4);}
          const job=s.jobs.find(j=>j.tile===t.id);if(job&&c.zoom>.65)text(x,y+21,`${job.remaining}T · BUILDING`);
          if(!live){g.fillStyle(0x071111,.62);g.fillPoints(polygon(x,y),true);}
        }
        if(distance(tileById(s.scout.tile,s)!,t)<=s.scout.moves){g.lineStyle(1,0x8cbbb4,.38);g.strokePoints(polygon(x,y,R-5),true);}
        if(t.id===selected){g.lineStyle(3,0xedcc83);g.strokePoints(polygon(x,y,R-3),true);}
        if(t.id===s.scout.tile){g.fillStyle(0x102322);g.fillEllipse(x,y-23,33,19);g.lineStyle(2,0xb3dbcd);g.strokeEllipse(x,y-23,33,19);g.lineBetween(x-7,y-14,x-4,y-8);g.lineBetween(x+7,y-14,x+4,y-8);g.fillStyle(0xc5b57d);g.fillRect(x-5,y-10,10,4);}
      }
    }
  }
  useEffect(()=>{
    const game=new Phaser.Game({type:Phaser.AUTO,parent:host.current!,backgroundColor:'#0e1918',scale:{mode:Phaser.Scale.RESIZE,width:host.current!.clientWidth,height:host.current!.clientHeight},scene:Frontier,render:{antialias:true},banner:false,audio:{noAudio:true}});
    return()=>{scene.current=null;game.destroy(true);};
  },[]);
  useEffect(()=>{if(scene.current)scene.current.dirty=true;},[state,selected]);
  useEffect(()=>{const sc=scene.current;if(!sc)return;if(command.action==='home')sc.focus(CAPITAL);if(command.action==='scout')sc.focus(latest.current.state.scout.tile);if(command.action==='selection')sc.focus(latest.current.selected);if(command.action==='in')sc.zoom(.2);if(command.action==='out')sc.zoom(-.2);},[command]);
  return <div className="map-canvas" ref={host} role="img" aria-label="Scrollable 50 by 50 hex world with fog of war. Drag to pan and scroll to zoom. Use sector coordinates and the scout controls for keyboard navigation."/>;
}
