import {bounds} from './worldSize'
import {pioneers} from './pioneers'
import {visibleDecks} from './development'
import {formationBadge,objectiveButton,settlementButton} from './mapButtons'
import {skyline,isRelic} from './legacy'
import {isAnomaly} from './expeditions'
import {visibleForce} from './campaign'
import {roads} from './towns'
import {borderLayer} from './territory'
import {rivalLand} from './game'
import {landscape} from './game'
import {markers} from './markers'
import {lazy,Suspense,useEffect,useRef,useState,type ComponentProps} from 'react'
import * as T from 'three'
import {facility,CAPITAL,world,tileById,distance,influence,type Tile} from './game'
import type {MapCommand} from './Atlas'
export type {MapCommand}
const Atlas=lazy(()=>import('./Atlas').then(m=>({default:m.WorldMap})))
type Props=ComponentProps<typeof Atlas>
const pos=(t:Tile)=>new T.Vector3(Math.sqrt(3)*(t.q-25+(t.r-25)/2),0,1.5*(t.r-25))
function terrain(host:HTMLDivElement,renderer:T.WebGLRenderer,latest:{current:Props}){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,300)
 const target=new T.Vector3(),canvas=renderer.domElement
 host.append(canvas)
 const borders=borderLayer(host)
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.setClearColor(0xbba67c)
 const sun=new T.DirectionalLight(0xffedc6,2.25)
 sun.position.set(-6,10,-4)
 scene.add(sun,new T.HemisphereLight(0xfff7df,0x82735f,1.75))
 const shapes={
   tile:new T.CylinderGeometry(.992,.992,1,6),
   rock:new T.DodecahedronGeometry(1),peak:new T.ConeGeometry(1,1,7),
   roof:new T.ConeGeometry(1,1,4).rotateY(Math.PI/4),
   beam:new T.BoxGeometry(),
   rim:new T.RingGeometry(.91,.99,6,1,Math.PI/6).rotateX(-Math.PI/2),

 }
 type Shape=keyof typeof shapes
 const material=new T.MeshStandardMaterial({flatShading:true,roughness:1})
 const meshes=new Map<Shape,T.InstancedMesh>()
 const dummy=new T.Object3D(),color=new T.Color()
 const ids:string[]=[],labels:{node:HTMLElement;at:T.Vector3}[]=[]
 // Fit both outer cells of the two-move opening radius on a narrow display.
 let scale=latest.current.quiet?Math.max(33,Math.min(58,(host.clientWidth-84)/(4*Math.sqrt(3)))):58,tilt=.94
 function add(k:Shape,x:number,y:number,z:number,w:number,h:number,d:number,tint:number,rot=0,lean=0){
   let mesh=meshes.get(k)
   if(!mesh||mesh.count===mesh.instanceMatrix.count){
     const next=new T.InstancedMesh(shapes[k],material,mesh?mesh.count*2:256)
     next.count=0;next.frustumCulled=false
     if(mesh){for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,dummy.matrix);next.setMatrixAt(i,dummy.matrix);mesh.getColorAt(i,color);next.setColorAt(i,color)}
       next.count=mesh.count;scene.remove(mesh);mesh.dispose()}
     meshes.set(k,next);scene.add(next);mesh=next
   }
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,rot,lean);dummy.updateMatrix()
   mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,color.setHex(tint))
 }
 function draw(){
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   camera.left=-w/scale/2;camera.right=-camera.left;camera.top=h/scale/2;camera.bottom=-camera.top
   camera.position.copy(target).add(new T.Vector3(0,100*Math.sin(tilt),100*Math.cos(tilt)))
   camera.lookAt(target);camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   borders.draw(latest.current.state,t=>{
     const point=pos(t)
     point.y=.27
     point.project(camera)
     return {x:(1+point.x)*w/2,y:(1-point.y)*h/2}
   },scale,scale*Math.sin(tilt))
   host.style.setProperty('--mark-size',Math.min(14,scale*.218)+'px')
   host.dataset.detail=scale<32?'far':scale<48?'mid':'near'
   for(const {node,at} of labels){
     const p=at.clone().project(camera)
     node.hidden=Math.abs(p.x)>1.2||Math.abs(p.y)>1.2
     node.style.left=(p.x+1)*50+'%';node.style.top=(1-p.y)*50+'%'
   }
 }
 function rebuild(){
   const {state:s,selected}=latest.current,known=new Set(s.explored),workers=new Set(pioneers(s).map(({p})=>p.tile))
   meshes.forEach(m=>m.count=0);ids.length=0
   labels.splice(0).forEach(l=>l.node.remove())
   const links=new Map<string,string[]>()
   for(const path of roads(s))for(let i=1;i<path.length;i++){
     const a=path[i-1],b=path[i]
     links.set(a,[...links.get(a)??[],b])
     links.set(b,[...links.get(b)??[],a])
   }
   for(const t of world(s)){
     const {x,z}=pos(t),charted=known.has(t.id),sea=charted&&t.terrain==='water'
     const captured=s.realm.cities.includes(t.id)
     const n=(Math.sin(t.q*237+t.r*47+s.seed)*1271%1+1)%1
     const y=!charted?0:sea?.04:t.terrain==='ridge'?.48:.21+n*.12
     const poi=charted?s.resourceSites[t.id]:undefined
     const land=charted&&!poi?landscape(t):undefined
     const base=!charted?0xb4a37f:land==='Forest'?0x588349:land?0xb5be59:sea?0x388c99:t.terrain==='ruins'?0x887c68:t.terrain==='ridge'?0x998269:n<.35?0xb29c51:n<.75?0x96a15a:0x799451
     ids.push(t.id);add('tile',x,(y-.55)/2,z,1,y+.55,1,base)
     if(charted){
       for(const key of links.get(t.id)??[]){
         const end=pos(tileById(key,s)!),dx=end.x-x,dz=end.z-z
         const rot=Math.atan2(-dz,dx)
         add('beam',x+dx/4,y+.035,z+dz/4,.91,.05,.19,0x684020,rot)
         add('beam',x+dx/4,y+.065,z+dz/4,.91,.02,.09,0xffcc75,rot)
       }
       const site=facility(t),online=s.city.online.includes(t.id)
       const hostile=visibleForce(s,t.id)
       if(hostile&&hostile.kind!=='Scout'){
         add('beam',x,y+.49,z,.07,.98,.07,0x2b2220)
         add('beam',x+.2,y+.88,z,.46,.31,.08,hostile.kind==='Core'?0x931edf:0xe43418)
         add('beam',x+.2,y+.88,z+.05,.1,.1,.04,0xffe4a3)
       }
       const village=s.realm.villages[t.id]
       const historic=s.legacy?.sites[t.id],landmark=historic?.name??s.campaign.sites[t.id]
       const settlement=!!village||t.id===CAPITAL||s.outposts.includes(t.id)||t.name&&t.rival
       if(s.outposts.includes(t.id)){
         const px=x-.48
         add('beam',px,y+.53,z+.22,.09,1.06,.09,0x483526)
         add('beam',px+.15,y+.95,z+.22,.34,.23,.045,0x176459)
         add('beam',px,y+.66,z+.22,.35,.12,.32,0xe8b454)
       }
       if(hostile?.kind==='Scout'){
         // Scarlet greatcoat, brass goggles, and a crested cap.
         for(const side of [-1,1]){
           add('beam',x+side*.083,y+.13,z,.105,.26,.14,0x23232b)
           add('beam',x+side*.19,y+.35,z,.09,.25,.13,0x912620)
         }
         add('beam',x,y+.34,z,.31,.34,.23,0xba271d)
         add('beam',x,y+.31,z,.33,.053,.25,0x302321)
         add('rock',x,y+.61,z,.17,.18,.16,0x302224)
         add('beam',x,y+.63,z+.145,.3,.075,.05,0xffc746)
         add('beam',x,y+.77,z,.4,.18,.34,0x901d21)
         add('beam',x,y+.69,z+.08,.39,.052,.33,0x171c21)
         add('rock',x+.135,y+.92,z,.066,.15,.066,0xffc841)
       }else if(s.campaign.camps[t.id]){
         const camp=s.campaign.camps[t.id],machine=camp.kind==='Automata'
         add('rim',x,y+.04,z,.75,1,.75,camp.count?0xbd5728:0x62544b)
         for(const side of [-1,1]){
           const px=x+side*.38
           if(!camp.count){
             add('rock',px,y+.07,z,.23,.12,.26,0x413c36)
             continue
           }
           if(machine){
             add('beam',px,y+.24,z,.32,.48,.41,0x313842)
             add('beam',px,y+.4,z,.35,.09,.44,0xff5025)
             add('beam',px,y+.63,z,.16,.31,.15,0x29262c)
           }else{
             add('roof',px,y+.2,z,.34,.44,.37,0x9e3924)
             add('beam',px,y+.11,z+.19,.12,.23,.19,0x32241d)
           }
         }
         if(camp.count)add('rock',x,y+.14,z+.35,.15,.23,.15,0xffac32)
       }else if(settlement&&!s.outposts.includes(t.id)){
         const level=t.id===CAPITAL?skyline(s):village?.level??0
         const industrial=t.id===CAPITAL&&level>0
         if(industrial){
           // Brass gatehouse, stacks and the illuminated furnace of the growing capital.
           add('rim',x,y+.04,z,.88,1,.88,0xd6a54a)
           add('beam',x,y+.28,z,.63,.56,.58,0x455957)
           add('beam',x,y+.58,z,.72,.08,.68,0xca8847)
           add('beam',x,y+.24,z+.305,.24,.34,.04,0xffbb4d)
           for(let j=0;j<level;j++){
             const px=x-.52+j*.32,h=.75+j%2*.32
             add('beam',px,y+h/2,z-.38,.16,h,.16,0x423933)
             for(const band of [h-.18,h])add('beam',px,y+band,z-.38,.19,.067,.19,0xd29350)
             add('beam',px,y+h+.045,z-.38,.11,.02,.11,0xffce59)
           }
           if(level>=2)for(const side of [-1,1]){
             const px=x+side*.58
             add('beam',px,y+.29,z,.29,.58,.41,0x32575b)
             add('roof',px,y+.71,z,.26,.27,.32,0xbd763e)
             for(const i of [-1,1])add('beam',px+i*.06,y+.33,z+.21,.05,.14,.025,0x96eced)
           }
           if(level>=3){
             add('beam',x,y+.82,z,.39,.46,.39,0x174e53)
             add('rock',x,y+1.06,z,.28,.23,.28,0xdeb463)
             add('beam',x,y+1.31,z,.06,.42,.06,0x60442f)
             add('rock',x,y+1.56,z,.08,.11,.08,0x8affff)
           }
         }
         const decks=visibleDecks(t.id===CAPITAL?s.city:village?.city??s.realm.captured[t.id],t.id===CAPITAL)
         if(decks){
           const height=(industrial?1.03:.83)+(decks-1)*.24
           for(let k=1;k<decks;k++){
             add('beam',x,y+height-.24*k,z+.18,1.18,.07,.36,0xd6ae68)
             add('beam',x,y+height-.24*k+.12,z+.18,.79,.14,.32,0x326161)
           }
           for(const side of [-1,1]){
             add('beam',x+side*.47,y+height/2,z+.18,.10,height,.15,0x2c4951)
             add('beam',x+side*.47,y+height,z+.18,.48,.12,.5,0xd49b56)
             add('beam',x+side*.47,y+height+.18,z+.18,.3,.34,.31,0x326161)
             add('beam',x+side*.47,y+height+.18,z+.34,.2,.07,.02,0x94ebdf)
             add('roof',x+side*.47,y+height+.41,z+.18,.26,.18,.26,0xd3964d)
           }
           add('beam',x,y+height,z+.18,.98,.075,.17,0xd6ae68)
         }
         const houses=industrial?3+level:t.id===CAPITAL?4:village?2+level:3
         for(let i=0;i<houses;i++){
           const a=industrial?x-.58+i*1.16/(houses-1):x+.49*Math.cos(i*2.4)
           const b=industrial?z+.45+.11*Math.sin(i):z+.46*Math.sin(i*2.4),h=industrial?.22+i%2*.06:.28+i%3*.09
           add('beam',a,y+h/2,b,.34,h,.32,0xe8c68a,.24)
           add('roof',a,y+h+.12,b,.32,.29,.31,i%2?0xa03922:0x593632,.24)
           add('beam',a,y+.12,b+.165,.08,.2,.035,0x422c22)
         }
         if(village?.specialization!==undefined){
           const color=[0xeac854,0xd17040,0x69e7ff,0x77bd86,0xd7362c][village.specialization]
           add('rim',x,y+.05,z,.85,1,.85,color)
           add('beam',x-.35,y+.54,z-.27,.28,1.08,.28,0x1f4149)
           add('roof',x-.35,y+1.17,z-.27,.32,.23,.32,color)
         }
         const bannerX=x+(industrial?-.62:0)
         add('beam',bannerX,y+.53,z,.055,1.06,.055,0x4c3323)
         add('beam',bannerX+.19,y+.94,z,.38,.22,.04,village?({Neutral:0xfff2cd,Occupied:0xb7321e,Claimed:0x14515a})[village.status]:t.rival&&!captured?0xb7321e:0x14515a)
       }else if(s.outposts.includes(t.id)&&!site){
         add('beam',x+.15,y+.21,z,.53,.42,.48,0xbc8656)
         add('roof',x+.15,y+.52,z,.49,.27,.49,0x236056)
       }else if(isRelic(landmark)){
         const glow=historic?(historic.restored?0x56ffd2:0x83614b):0xffcf67
         const height=historic&&!historic.restored?.25:1
         add('rim',x,y+.055,z,.81,1,.81,glow)
         if(landmark==='Last Relay'){
           for(const side of [-1,1])add('beam',x+.22*side,y+.52*height,z,.09,1.1*height,.12,0x2a444e,0,.3*side)
           for(let i=0;i<12;i++){
             const angle=i*Math.PI/6
             add('beam',x+.35*Math.cos(angle),y+(.93+.35*Math.sin(angle))*height,z,.1,.19*height,.12,i%3?0x8c5534:glow,0,angle)
           }
           add('rock',x,y+.93*height,z,.15,.15,.15,glow)
         }else for(let i=-1;i<=1;i++){
           const px=x+i*.39,h=(i===0?1.25:.78)*height,glass=landmark==='Glass Meridian'
           add('beam',px,y+h/2,z,.31,h,.42,glass?0x1c5966:0x644334)
           for(const f of [.32,.66,.94])add('beam',px,y+h*f,z,.34,.06,.46,glass?0x83d5d8:0xc7804a)
           add('beam',px,y+.32*height,z+.24,.12,.55*height,.03,glow)
           if(!glass)add('rock',px,y+h,z,.21,.21*height,.21,0xb57d42)
         }
       }else if(s.campaign.sites[t.id]&&isAnomaly(s.campaign.sites[t.id])){
         // A floating crystal framed by broken arcs, distinct from the brass crates.
         add('rim',x,y+.05,z,.56,1,.56,0x57e4ec)
         add('rock',x,y+.56,z,.19,.33,.19,0x66ffff)
         for(const sign of [-1,1])for(let i=-3;i<=3;i++){
           const angle=i*Math.PI/10
           add('beam',x+sign*.42*Math.cos(angle),y+.54+.42*Math.sin(angle),z,.09,.12,.13,i%2?0x246079:0x79dff8,0,sign*angle)
         }
       }else if(s.campaign.sites[t.id]){
         // A brass signal mast and two salvage crates stand above the grass.
         add('beam',x,y+.48,z,.07,.96,.07,0x453322)
         add('beam',x,y+.95,z,.22,.22,.22,0xffcf4c,Math.PI/4)
         for(const i of [-1,1]){
           add('beam',x+.25*i,y+.15,z+.08*i,.4,.3,.36,0x5c4329)
           add('beam',x+.25*i,y+.29,z+.08*i,.09,.05,.38,0xe5b45a)
         }
       }else if(t.terrain==='ridge'){
         for(let i=0;i<3;i++){
           const a=x+(i-1)*.4,b=z+i%2*.26-.13,h=i===1?1.15+n:.78+n*.44
           add('peak',a,y+h/2,b,.61,h,.58,0x877361,i)
           add('peak',a,y+h*.87,b,.18,h*.28,.17,0xf4e5c3,i)
         }
       }else if(sea){
         for(let i=-1;i<=1;i++)add('beam',x+i*.18,y+.012,z+i*.32,.44,.012,.033,0xa6ddcf,.1)
       }else if(site==='Foundry'){
         add('beam',x,y+.23,z,.93,.46,.6,0x493932)
         for(const i of [-1,0,1]){
           const h=i===0?.95:.69
           add('beam',x+i*.29,y+h/2,z-.12,.18,h,.2,0x353639)
           add('beam',x+i*.29,y+h-.08,z-.12,.22,.09,.24,0xc38042)
           add('beam',x+i*.29,y+.22,z+.31,.17,.23,.05,online?0xff9821:0x231e1c)
         }
       }else if(t.terrain==='ruins'){
         const iron=0x253744, shell=0xadbcb6, copper=0xb76232, light=online?0x58ffff:0x457780
         const side=n>.5?1:-1
         // Fractured induction ring, with a few surviving conductor strips.
         const cx=x+.21*side
         for(let i=0;i<20;i++){
           if(i===3||i===4||i===5||i===12||i===13)continue
           const angle=i*Math.PI/10
           const px=cx+.425*Math.cos(angle),py=y+.39+.425*Math.sin(angle)
           add('beam',px,py,z-.09,.115,.14,.15,i%4?iron:copper,0,angle)
           if(i%3!==0)add('beam',px,py,z-.008,.034,.126,.016,light,0,angle)
         }
         // Split ceramic cladding exposes the dark core and a snapped mast.
         const tx=x-.34*side,h=.72+n*.48
         add('beam',tx,y+h/2,z-.19,.31,h,.34,iron)
         for(const sign of [-1,1]){
           const top=h+sign*.14
           add('beam',tx+sign*.135,y+top/2,z-.17,.095,top,.39,shell)
         }
         add('beam',tx,y+h+.07,z-.2,.038,.25,.04,copper,0,side*.25)
         for(let i=0;i<4;i++)if(i!==2)add('beam',tx,y+.2+i*.14,z,.09,.065,.04,light)
         add('beam',tx,y+.24,z-.16,.39,.08,.41,copper)
         add('beam',x+.18*side,y+.12,z+.22,.18,.61,.19,shell,0,side*1.23)
         for(let i=0;i<8;i++){
           const angle=i*2.4+n
           add('rock',x+.6*Math.cos(angle),y+.05,z+.44*Math.sin(angle),.13,.08,.1,[iron,copper,0x566445,shell][i%4],angle)
         }
       }else if(poi){
         const accent=s.claims.includes(t.id)?0x5cccef:s.realm.frontier[t.id]?0xdb6653:0xffefbf
         add('beam',x,y+.05,z,.94,.1,.62,0x4a3831)
         if(poi==='materials'||poi==='gold'){
           // Gantry, lift cage and ore carts.
           for(const side of [-1,1]){
             add('beam',x+side*.24,y+.42,z-.04,.09,.86,.13,0x463b31,0,side*.18)
             add('beam',x+side*.18,y+.46,z,.06,.58,.08,0xb37a46,0,-side*.69)
             add('rock',x+side*.47,y+.15,z+.1,.22,.18,.25,poi==='gold'?0xffce41:0x6b7072)
           }
           add('beam',x,y+.88,z,.66,.12,.28,poi==='gold'?0xffcd47:0xbf773c)
           add('beam',x,y+.65,z+.1,.04,.5,.04,0x292931)
           add('beam',x,y+.36,z+.15,.26,.22,.21,accent)
         }else if(poi==='data'){
           add('beam',x,y+.31,z,.46,.58,.46,0x224259)
           for(let i=0;i<3;i++)add('beam',x,y+.25+i*.16,z,.51,.045,.51,0x50e2e7)
           add('beam',x,y+.73,z,.05,.38,.05,0x493931)
           add('rock',x,y+.94,z,.14,.18,.14,accent)
         }else{
           add('beam',x,y+.26,z-.13,.67,.38,.43,0xf4d499)
           add('roof',x,y+.56,z-.13,.56,.32,.39,0x406345)
           for(let i=0;i<5;i++){
             add('beam',x,y+.1,z+.13+i*.09,.88,.14,.075,i%2?0xa2aa3b:0xedc453)
           }
         }
       }else if(land){
         // Leave the foreground open for the chosen crop or herd.
       }else{
         for(let i=0;i<5;i++){
           const a=x+.57*Math.sin(i*1.4+n),b=z+.54*Math.cos(i*1.4+n)
           if(n>.42){
             add('beam',a,y+.12,b,.05,.25,.05,0x563c25)
             add('peak',a,y+.3+n*.1,b,.15,.34+i*.048,.15,i%2?0x255747:0x436a37)
           }else add('rock',a,y+.04,b,.12,.08,.1,0x988367,i)
         }
       }
       if(t.id===CAPITAL){
           for(let i=1;i<s.factory+Number(s.realm.market);i++){
             const a=x-.55+i*.21
             add('beam',a,y+.49,z-.22,.16,.98,.16,0x694c38)
             add('beam',a,y+.98,z-.22,.22,.12,.22,0xc89951)
           }
         }
       if(land){
         const use=s.city.land[t.id],forest=land==='Forest'
         const lush=forest?0x245740:0xd7bd58
         for(let i=0;i<7;i++){
           const dx=(i%4-1.5)*.35+(i>3?.16:0),dz=i>3?-.12:-.42
           const h=.37+.18*Math.sin(i*2+n)
           if(forest){
             add('beam',x+dx,y+.16,z+dz,.07,.32,.07,0x714832)
             add('rock',x+dx,y+.26+h*.34,z+dz,.23,h*.64,.22,i%2?lush:0x498b43)
             if(use==='farm')add('rock',x+dx,y+.36,z+dz+.2,.058,.06,.06,0xff672d)
           }else for(let k=-1;k<=1;k++)add('beam',x+dx+k*.065,y+.085,z+dz,.028,.18,.028,k?lush:0x699638,0,k*.38)
         }
         if(use==='farm'){
           for(let i=0;i<4;i++)add('beam',x,y+.055,z+.09+i*.14,1-i*.09,.095,.095,i%2?0xdfab45:0x804421)
         }else if(use==='graze'||!forest){
           for(const side of [-1,1]){
             const px=x+side*.29,pz=z+.25+side*.08
             for(const k of [-1,1])add('beam',px+k*.1,y+.09,pz,.05,.18,.1,0x4a3023)
             add('beam',px,y+.2,pz,.34,.19,.18,forest?0xcf8875:0xffefd1)
             add('beam',px+side*.18,y+.25,pz,.13,.16,.16,0x543728)
           }
         }
       }
       const marks=markers(s,t)
       function badge(kind:string,offset:number){
         const node=document.createElement(kind==='scout'?'button':'span')
         node.className='hex-mark '+kind
         host.append(node)
         labels.push({node,at:new T.Vector3(x,.33,z+offset)})
         return node
       }
       if(t.id===latest.current.objective){
         const node=objectiveButton(t.id,latest.current.targets.get(t.id),!!latest.current.march,key=>latest.current.onSelect(key),s.realm.villages[t.id]?.name)
         host.append(node)
         labels.push({node,at:new T.Vector3(x,y+.12,z)})
         add('rim',x,y+.06,z,.98,1,.98,0xffcb53)
       }else if(marks.settlement){
         const node=settlementButton(t.id,marks.settlement,(key,panel)=>latest.current.onSettlement(key,panel))
         host.append(node)
         labels.push({node,at:new T.Vector3(x,.21,z+.66)})
       }else if(marks.base&&(!latest.current.quiet||hostile||s.claims.includes(t.id)||s.turn>1&&s.realm.villages[t.id])){
         const node=badge(hostile?.kind==='Scout'?'scout':marks.important?'landmark':'deposit',.51)
         if(hostile?.kind==='Scout'){
           node.setAttribute('aria-label','Inspect enemy scout at '+t.id)
           node.onclick=()=>latest.current.onSelect(t.id)
         }
         node.textContent=marks.base
         if(poi&&!hostile){
           node.classList.add('resource-mark')
           node.dataset.held=s.claims.includes(t.id)?'home':s.realm.frontier[t.id]?'rival':'neutral'
         }
         if(s.campaign.sites[t.id]&&!hostile)node.classList.add(isAnomaly(s.campaign.sites[t.id])?'anomaly':'find')
         if(isRelic(landmark))node.classList.add('ancient')
         if(village?.status==='Occupied')node.classList.add('occupied')
         if(hostile)node.style.background='#832a22'
       }
       if(marks.units){
         const node=formationBadge(t.id,marks,(key,worker)=>latest.current.onToken(key,worker))
         host.append(node)
         const offset=marks.base||latest.current.targets.has(t.id)?-.49:0
         labels.push({node,at:new T.Vector3(x,.33,z+offset)})
       }
     }

     const cost=latest.current.targets.get(t.id)
     if(cost&&t.id!==latest.current.objective){
       const attack=cost==='Encounter'||cost.startsWith('Capture')
       add('rim',x,y+.048,z,.92,1,.92,attack?0xff692b:0x65ffea)
       const node=document.createElement(cost==='Encounter'?'button':'span')
       if(cost==='Encounter'){
         node.setAttribute('aria-label','Engage at '+t.id)
         node.onclick=()=>latest.current.onSelect(t.id)
       }
       node.className='move-cost'+(attack?' attack':'')
       node.textContent=cost==='Encounter'?'⚔':attack?'−10':cost.split(' ')[0]
       host.append(node);labels.push({node,at:new T.Vector3(x,y+.03,z)})
     }
     if(t.id===selected)add('rim',x,y+.035,z,1,1,1,0xffef92)
     if(workers.has(t.id)){
       const px=x+.42,pz=z+.23
       for(const side of [-1,1])add('beam',px+side*.064,y+.1,pz,.085,.2,.11,0x25251f)
       add('beam',px,y+.29,pz,.25,.23,.16,0x1a5953)
       add('rock',px,y+.48,pz,.11,.12,.11,0xe1aa76)
       add('beam',px,y+.56,pz,.29,.06,.26,0xe39c39)
       add('beam',px+.17,y+.31,pz,.035,.57,.04,0x613a1c)
       add('beam',px+.17,y+.59,pz,.22,.09,.08,0x657578)

     }
   }
   meshes.forEach(m=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.boundingSphere=null})
   draw()
 }
 function zoom(delta:number){scale=T.MathUtils.clamp(scale+delta,15,90);draw()}
 let drag:number[]|undefined
 canvas.onpointerdown=e=>{if(!latest.current.disabled){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,target.x,target.z]}}
 canvas.onpointermove=e=>{
   if(!drag)return
   const {min,max}=bounds(latest.current.state)
   target.z=T.MathUtils.clamp(drag[3]-(e.clientY-drag[1])/scale/Math.sin(tilt),1.5*(min-25),1.5*(max-25))
   const shift=target.z/3
   target.x=T.MathUtils.clamp(drag[2]-(e.clientX-drag[0])/scale,Math.sqrt(3)*(shift+min-25),Math.sqrt(3)*(shift+max-25));draw()
 }
 canvas.onpointercancel=()=>{drag=undefined}
 canvas.onpointerup=e=>{
   const start=drag;drag=undefined
   if(!start||latest.current.disabled||Math.hypot(e.clientX-start[0],e.clientY-start[1])>6)return
   const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
   ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera)
   const index=ray.intersectObject(meshes.get('tile')!)[0]?.instanceId
   if(index!==undefined){latest.current.onSelect(ids[index])}
 }
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?-5:5)}
 const resize=()=>{renderer.setSize(host.clientWidth,host.clientHeight);draw()}
 const observer=new ResizeObserver(resize);observer.observe(host);resize();rebuild()
 return {rebuild,command({action}:MapCommand){
   if(action==='in'||action==='out')return zoom(action==='in'?8:-8)
   const {state,selected,objective}=latest.current
   if(action==='home'&&objective&&(host.parentElement?.clientHeight??host.clientHeight)<=720){
     target.copy(pos(tileById(CAPITAL,state)!)).lerp(pos(tileById(objective,state)!),.6)
     draw();return
   }
   if(action==='objective'&&objective){
     target.copy(pos(tileById(objective,state)!))
     if(host.clientWidth>520&&host.clientHeight>560&&!latest.current.march)target.lerp(pos(tileById(state.scout.tile,state)!),.5)
     draw();return
   }
   target.copy(pos(tileById(action==='selection'?selected:action==='scout'?state.scout.tile:CAPITAL,state)!));draw()
 },angle(){tilt=tilt<1?1.32:.94;draw()},destroy(){
   borders.remove();observer.disconnect();meshes.forEach(m=>m.dispose());Object.values(shapes).forEach(g=>g.dispose());material.dispose();renderer.dispose();canvas.remove();labels.forEach(l=>l.node.remove())
 }}
}
export function WorldMap(props:Props){
 const host=useRef<HTMLDivElement>(null),view=useRef<ReturnType<typeof terrain>|null>(null),latest=useRef(props)
 latest.current=props
 const [flat,setFlat]=useState(false),[high,setHigh]=useState(false)
 useEffect(()=>{
   if(flat)return
   let renderer:T.WebGLRenderer
   try{renderer=new T.WebGLRenderer({antialias:true})}catch{setFlat(true);return}
   view.current=terrain(host.current!,renderer,latest)
   return()=>{view.current?.destroy();view.current=null}
 },[flat])
 useEffect(()=>view.current?.rebuild(),[props.state,props.selected,props.targets,props.objective,props.quiet,props.march])
 useEffect(()=>view.current?.command(props.command),[props.command])
 if(flat)return <Suspense fallback="Loading atlas…"><Atlas {...props}/></Suspense>
 return <><div ref={host} className="map-canvas relief"/><button className="tilt" onClick={()=>{view.current?.angle();setHigh(!high)}}>{high?'Angled view':'Overhead view'}</button></>
}
