import {visibleDecks} from './development'
import {formationBadge,objectiveButton,settlementButton} from './mapButtons'
import {isAnomaly} from './expeditions'
import {visibleForce} from './campaign'
import {roads} from './towns'
import {borderLayer} from './territory'
import {rivalLand} from './game'
import {landscape} from './game'
import type {Controls} from './movement'
import {markers} from './markers'
import {stage,stages} from './realm'
import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import {bounds} from './worldSize'
import { facility,CAPITAL, world, tileById, influence, distance, type State, type Tile } from './game';
export type MapCommand = { action: 'home' | 'scout' | 'in' | 'out' | 'selection' | 'objective'; sequence: number };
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
export function WorldMap({state,selected,onSelect,command,disabled,...controls}: Controls & {state:State;selected:string;onSelect:(id:string)=>void;command:MapCommand;disabled:boolean}) {
  const host=useRef<HTMLDivElement>(null), scene=useRef<Frontier|null>(null);
  const latest=useRef({...controls,state,selected,onSelect,disabled}); latest.current={...controls,state,selected,onSelect,disabled};
  class Frontier extends Phaser.Scene {
    borders!:ReturnType<typeof borderLayer>;
    ink!:Phaser.GameObjects.Graphics;
    labels:Phaser.GameObjects.Text[]=[];
    dragStart={x:0,y:0,scrollX:0,scrollY:0}; dragging=false; lastSeed=-1; dirty=true;
    create() {
      this.borders=borderLayer(host.current!)
      this.events.once('destroy',this.borders.remove)
      scene.current=this; this.ink=this.add.graphics();
      const {size,min}=bounds(latest.current.state)
      this.cameras.main.setBounds(DX*min*1.5,DY*min,DX*size*1.5+PAD*2,DY*size+PAD*2);
      const zoom=latest.current.quiet?Phaser.Math.Clamp((this.cameras.main.width-84)/(4*DX),.9,1.34):1.34
      this.cameras.main.setZoom(zoom); this.focus(CAPITAL); this.paint();
      this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{ if(latest.current.disabled)return; this.dragging=true; this.dragStart={x:p.x,y:p.y,scrollX:this.cameras.main.scrollX,scrollY:this.cameras.main.scrollY}; });
      this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{ if(!this.dragging || latest.current.disabled)return; const c=this.cameras.main; c.setScroll(this.dragStart.scrollX-(p.x-this.dragStart.x)/c.zoom,this.dragStart.scrollY-(p.y-this.dragStart.y)/c.zoom); this.dirty=true; });
      this.input.on('pointerup',(p:Phaser.Input.Pointer)=>{const was=this.dragging;this.dragging=false;if(!was || latest.current.disabled)return;if(Math.hypot(p.x-this.dragStart.x,p.y-this.dragStart.y)>7)return;const pos=this.cameras.main.getWorldPoint(p.x,p.y);const id=hexAt(pos.x,pos.y);if(tileById(id,latest.current.state)){latest.current.onSelect(id);}});
      this.input.on('gameout',()=>{this.dragging=false;});
      this.input.on('wheel',(_p:Phaser.Input.Pointer,_o:unknown,_dx:number,dy:number)=>{if(!latest.current.disabled)this.zoom(dy>0?-.15:.15);});
      this.scale.on('resize',()=>{this.dirty=true;});
    }
    focus(id:string) {
      const {state,objective}=latest.current
      const t=tileById(id,state)
      if(!t)return
      const p=position(t)
      if(id===CAPITAL&&objective&&(host.current?.parentElement?.clientHeight??this.cameras.main.height)<=720){
        const target=position(tileById(objective,state)!)
        p.x+=(target.x-p.x)*.6
        p.y+=(target.y-p.y)*.6
      }
      this.cameras.main.centerOn(p.x,p.y)
      this.dirty=true
    }
    zoom(delta:number) {const c=this.cameras.main; const p=c.getWorldPoint(c.width/2,c.height/2);c.setZoom(Phaser.Math.Clamp(c.zoom+delta,.35,1.8));c.centerOn(p.x,p.y);this.dirty=true;}
    update(){if(this.dirty){this.dirty=false;this.paint();}}
    paint() {
      const {state:s,selected}=latest.current;
      if(this.lastSeed!==s.seed){this.lastSeed=s.seed;this.focus(CAPITAL);}
      const g=this.ink,c=this.cameras.main;g.clear();for(const l of this.labels)l.destroy();this.labels=[];
      const explored=new Set(s.explored);
      const width=c.width/c.zoom,height=c.height/c.zoom;
      // Calculate bounds directly: the camera matrix updates after the scene update.
      const left=c.scrollX+(c.width-width)/2-R*2,right=left+width+R*4,up=c.scrollY+(c.height-height)/2-R*2,down=up+height+R*4;
      this.borders.draw(s,t=>{
        const p=position(t)
        return {x:(p.x-left-2*R)*c.zoom,y:(p.y-up-2*R)*c.zoom}
      },R*c.zoom,R*c.zoom)
      const text=(x:number,y:number,label:string,units=false)=>{
        const tag=this.add.text(x,y,label,{fontFamily:'Barlow, sans-serif',fontSize:'10px',fontStyle:'bold',color:units?'#fff5cb':'#ffedc4',backgroundColor:units?'#833928':'#193633',padding:{x:3,y:1}}).setOrigin(.5)
        tag.setScale(Math.min(1,48/tag.width))
        this.labels.push(tag)
      }
      if(host.current){
        host.current.style.setProperty('--mark-size',Math.min(14,10*c.zoom)+'px')
        host.current.dataset.detail=c.zoom<.8?'far':c.zoom<1.15?'mid':'near'
      }
      host.current?.querySelectorAll('.flat-handle').forEach(node=>node.remove())
      for(const t of world(s)) {
        const {x,y}=position(t);if(x<left||x>right||y<up||y>down)continue;
        const known=explored.has(t.id);
        if(!known){g.fillStyle(0xbab38b);g.fillPoints(polygon(x,y),true);g.lineStyle(1,0x594d32,.13);g.strokePoints(polygon(x,y),true);}
        else {
          g.fillStyle(t.terrain==='water'?0x83a69b:t.terrain==='ridge'?0xd9ae6c:t.terrain==='ruins'?0xe5bf82:0xedd092);g.fillPoints(polygon(x,y),true);
          g.lineStyle(1,0x624221,.26);g.strokePoints(polygon(x,y),true);
          // Engraved relief and field marks are stable as the chart scrolls.
          const ink=0x50351f;
          g.lineStyle(.8,ink,.34);
          for(let i=0;i<8;i++){
            const px=x+(t.q*13+t.r*7+i*19)%42-21,py=y+(t.r*13+t.q*17+i*11)%38-19;
            g.lineBetween(px,py,px+3,py-1);
          }
          if(t.terrain==='ridge'){
            for(const [ox,oy,h] of [[9,5,23],[-7,13,29],[12,17,14]]){
              const a=x+ox,b=y+oy;
              g.fillStyle(0xeed49b);g.fillTriangle(a-15,b,a,b-h,a+14,b);
              g.lineStyle(1.3,ink);g.lineBetween(a-15,b,a,b-h);g.lineBetween(a,b-h,a+14,b);
              g.lineStyle(.9,ink,.9);
              for(let i=1;i<8;i++)g.lineBetween(a+1,b-h+i*h/8,a+i*1.8,b-h+i*h/8+2);
            }
          }
          if(t.terrain==='ruins'){
            g.fillStyle(0x253744);g.fillRect(x-17,y-16,11,26)
            g.fillStyle(0xb76232);g.fillRect(x-19,y+3,15,3)
            g.fillStyle(0x65efec);g.fillRect(x-13,y-12,2,11)
            for(let i=0;i<16;i++){
              if([2,3,11,12,13].includes(i))continue
              const a=i*Math.PI/8,b=a+.36
              for(const width of [5,1.5]){
                g.lineStyle(width,width===5?0x253744:i%3?0x65efec:0xb76232)
                g.lineBetween(x+6+12*Math.cos(a),y-3+12*Math.sin(a),x+6+12*Math.cos(b),y-3+12*Math.sin(b))
              }
            }
            g.lineStyle(4,ink);g.lineBetween(x-6,y+9,x+3,y+5)
          }
          // Double coastline around the edge of the surveyed world.
          const points=polygon(x,y),inner=polygon(x,y,R-3);
          for(const [i,[dq,dr]] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]].entries()){
            const id=`${t.q+dq},${t.r+dr}`;
            if(explored.has(id) && (t.terrain==='water'||tileById(id,s)?.terrain!=='water'))continue;
            g.lineStyle(1.7,ink,.85);g.lineBetween(points[i].x,points[i].y,points[(i+1)%6].x,points[(i+1)%6].y);
            g.lineStyle(.8,ink,.6);g.lineBetween(inner[i].x,inner[i].y,inner[(i+1)%6].x,inner[(i+1)%6].y);
          }
          if(t.terrain==='water'){g.lineStyle(1,0x244c45,.4);for(let k=-1;k<=1;k++)g.lineBetween(x-13,y+k*8,x+13,y+k*8);}
          const site=facility(t)

          const poi=s.resourceSites[t.id]
          if(poi){
            const accent=s.claims.includes(t.id)?0x7ad3ff:s.realm.frontier[t.id]?0xec705e:0xffe9b2
            g.fillStyle(ink);g.fillRect(x-15,y+5,30,4)
            if(poi==='materials'||poi==='gold'){
              g.lineStyle(3,ink)
              for(const side of [-1,1]){
                g.lineBetween(x+side*10,y+5,x+side*5,y-15)
                g.lineBetween(x+side*8,y+3,x-side*5,y-12)
              }
              g.fillStyle(poi==='gold'?0xffc52a:0xae6032);g.fillRect(x-10,y-17,20,5)
              if(poi==='gold')for(const side of [-1,1])g.fillCircle(x+side*10,y+3,4)
              g.fillStyle(accent);g.fillRect(x-4,y-2,8,7)
            }else if(poi==='data'){
              g.fillStyle(0x254452);g.fillRect(x-8,y-10,16,16)
              g.fillRect(x-1,y-18,3,10)
              g.fillStyle(0x5cedf3)
              for(let i=0;i<3;i++)g.fillRect(x-9,y-9+i*5,18,2)
              g.fillStyle(accent);g.fillCircle(x,y-18,4)
            }else{
              g.fillStyle(ink);g.fillRect(x-12,y-6,24,12)
              g.fillStyle(0x4e6237)
              g.fillTriangle(x-16,y-5,x,y-17,x+16,y-5)
              for(let i=0;i<5;i++){
                g.fillStyle(i%2?accent:0xbfad41)
                g.fillRect(x-15+i*6,y-5,6,7)
              }
            }
          }else if(landscape(t)){
            const forest=landscape(t)==='Forest'
            g.fillStyle(forest?0x628951:0xc1bd68,.85);g.fillPoints(polygon(x,y,R-4),true)
            for(let i=-2;i<=2;i++){
              const px=x+i*9,py=y-4+(i%2)*6
              if(forest){g.fillStyle(0x235644);g.fillTriangle(px-6,py+8,px,py-10,px+6,py+8)}
              else {g.lineStyle(2,0x7a652a);g.lineBetween(px,py+6,px+3,py-5)}
            }
            if(s.city.land[t.id]==='farm'){
              g.lineStyle(3,0x934f2f)
              for(let k=0;k<3;k++)g.lineBetween(x-15,y+11+k*4,x+15,y+8+k*4)
            }else if(!forest||s.city.land[t.id]==='graze'){
              for(const dx of [-10,9]){g.fillStyle(0xfff2cb);g.fillRect(x+dx-6,y+9,12,7);g.fillStyle(ink);g.fillRect(x+dx+4,y+7,5,6)}
            }
          }else if(!site&&t.resource&&influence(s,t)){const col=t.resource==='materials'?0xcfb078:t.resource==='supplies'?0x91c6bf:0xa7abd7;g.fillStyle(0x423323);g.fillCircle(x,y,12);g.lineStyle(1,col);g.strokeCircle(x,y,12);if(t.resource==='materials'){g.fillStyle(col);g.fillRect(x-5,y-5,10,10);}else if(t.resource==='supplies'){g.fillStyle(col);g.fillTriangle(x,y-8,x-5,y+4,x+5,y+4);g.fillCircle(x,y+3,5);}else{g.lineStyle(2,col);g.strokeRect(x-5,y-5,10,10);}}
          if(s.realm.villages[t.id]||t.id===CAPITAL||s.outposts.includes(t.id)||t.name&&t.rival){const n=t.id===CAPITAL?3:2+(s.realm.villages[t.id]?.level??0);for(let i=0;i<n;i++){const bx=x-16+i*13,by=y+7;g.fillStyle(0x73715a);g.fillRect(bx,by-18,11,18);g.fillStyle(0x343a2d);g.fillTriangle(bx-2,by-18,bx+5,by-27,bx+13,by-18);g.fillStyle(0xe7b55e);g.fillRect(bx+4,by-12,3,4);}}
          const decks=visibleDecks(t.id===CAPITAL?s.city:s.realm.villages[t.id]?.city??s.realm.captured[t.id],t.id===CAPITAL)
          if(decks){
            const top=y-(decks-1)*4
            g.fillStyle(0x234848);g.fillRect(x-16,top-21,32,5*decks)
            for(let k=1;k<decks;k++){g.fillStyle(0xf6c36d);g.fillRect(x-16,y-18-k*4,32,2)}
            g.fillStyle(0x234848)
            for(const dx of [-12,9]){
              g.fillRect(x+dx-3,top-30,9,11)
              g.fillStyle(0xf6c36d);g.fillRect(x+dx,top-28,3,6);g.fillStyle(0x234848)
            }
          }
          if(s.extractors.includes(t.id)){g.fillStyle(0xb9d48e);g.fillCircle(x+17,y-15,4);}
          const hostile=visibleForce(s,t.id)
          if(!hostile&&s.campaign.sites[t.id]&&isAnomaly(s.campaign.sites[t.id])){
            g.fillStyle(0x15384e);g.fillCircle(x,y-4,14)
            g.lineStyle(2,0x70edff);g.strokeCircle(x,y-4,14)
            g.fillStyle(0x70edff);g.fillTriangle(x,y-15,x-6,y-4,x+6,y-4);g.fillTriangle(x,y+7,x-6,y-4,x+6,y-4)
          }
          const camp=s.campaign.camps[t.id]
          if(camp)for(const side of [-1,1]){
            const px=x+side*10
            g.fillStyle(0x413634)
            if(!camp.count)g.fillCircle(px,y+5,4)
            else if(camp.kind==='Raiders'){
              g.fillTriangle(px-10,y+8,px,y-10,px+10,y+8)
              g.fillStyle(0xc4532a);g.fillTriangle(px-7,y+6,px,y-6,px+7,y+6)
            }else{
              g.fillRect(px-6,y-9,12,17)
              g.fillStyle(0xff8040);g.fillRect(px-5,y-6,10,4)
            }
          }
          if(hostile?.kind==='Scout'){
            g.fillStyle(0x302224);g.fillCircle(x,y-10,9);g.fillRect(x-7,y,14,10)
            g.fillStyle(0xb62720);g.fillRect(x-9,y-4,18,10);g.fillRect(x-10,y-22,20,8)
            g.fillStyle(0xffc746);g.fillRect(x-7,y-12,14,3);g.fillCircle(x+7,y-24,3)
          }else if(hostile){g.fillStyle(0xc03220);g.fillTriangle(x-6,y-24,x+16,y-17,x-6,y-10);g.lineStyle(3,0x392924);g.lineBetween(x-6,y-24,x-6,y+6)}
          const marks=markers(s,t)
          const place=(node:HTMLElement,offset:number)=>{
            node.classList.add('flat-handle')
            node.style.left=(x-left-2*R)*c.zoom+'px'
            node.style.top=(y+offset-up-2*R)*c.zoom+'px'
            host.current?.append(node)
          }
          if(t.id===latest.current.objective){
            g.lineStyle(4,0xffc34c);g.strokePoints(polygon(x,y,R-2),true)
            place(objectiveButton(t.id,latest.current.targets.get(t.id),!!latest.current.march,key=>latest.current.onSelect(key),s.realm.villages[t.id]?.name),0)
          }else if(marks.settlement){
            place(settlementButton(t.id,marks.settlement,(key,panel)=>latest.current.onSettlement(key,panel)),18)
          }else if(marks.base&&(!latest.current.quiet||hostile||s.claims.includes(t.id)||s.turn>1&&s.realm.villages[t.id])&&c.zoom>(marks.important?.65:.9))text(x,y+18,marks.base)
          if(marks.units)place(formationBadge(t.id,marks,(key,worker)=>latest.current.onToken(key,worker)),marks.base||latest.current.targets.has(t.id)?-18:0)
        }
        const cost=latest.current.targets.get(t.id)
        if(cost&&t.id!==latest.current.objective){
          const attack=cost==='Encounter'||cost.startsWith('Capture')
          g.lineStyle(3,attack?0xd03915:0x057e72);g.strokePoints(polygon(x,y,R-3),true)
          if(cost==='Encounter'){
            const node=document.createElement('button')
            node.className='flat-handle move-cost attack'
            node.setAttribute('aria-label','Engage at '+t.id)
            node.textContent='⚔'
            node.style.left=(x-left-2*R)*c.zoom+'px'
            node.style.top=(y-up-2*R)*c.zoom+'px'
            node.onclick=()=>latest.current.onSelect(t.id)
            host.current?.append(node)
          }else text(x,y,attack?'−10':cost.split(' ')[0],true)
        }
        if(t.id===selected){g.lineStyle(3,0xa0291b);g.strokePoints(polygon(x,y,R-3),true);}

      }
      for(const path of roads(s))for(let i=1;i<path.length;i++){
        const a=position(tileById(path[i-1],s)!),b=position(tileById(path[i],s)!)
        g.lineStyle(6,0x693d1e);g.lineBetween(a.x,a.y,b.x,b.y)
        g.lineStyle(3,0xffcc75);g.lineBetween(a.x,a.y,b.x,b.y)
      }
    }
  }
  useEffect(()=>{
    const game=new Phaser.Game({type:Phaser.AUTO,parent:host.current!,backgroundColor:'#9a916d',scale:{mode:Phaser.Scale.RESIZE,width:host.current!.clientWidth,height:host.current!.clientHeight},scene:Frontier,render:{antialias:true},banner:false,audio:{noAudio:true}});
    return()=>{scene.current=null;game.destroy(true);};
  },[]);
  useEffect(()=>{if(scene.current)scene.current.dirty=true;},[state,selected,controls.targets,controls.objective,controls.quiet,controls.march]);
  useEffect(()=>{const sc=scene.current;if(!sc)return;if(command.action==='objective'&&latest.current.objective)sc.focus(latest.current.objective);if(command.action==='home')sc.focus(CAPITAL);if(command.action==='scout')sc.focus(latest.current.state.scout.tile);if(command.action==='selection')sc.focus(latest.current.selected);if(command.action==='in')sc.zoom(.2);if(command.action==='out')sc.zoom(-.2);},[command]);
  return <div className="map-canvas" ref={host} role="group" aria-label={`Scrollable ${bounds(state).size} by ${bounds(state).size} hex world with fog of war. Drag to pan and scroll to zoom. Use sector coordinates and the scout controls for keyboard navigation.`}/>;
}
