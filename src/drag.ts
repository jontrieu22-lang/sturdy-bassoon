import {groundRoutes,moveScout,tileById,type State} from './game'
import {march} from './realm'
import {occupants} from './markers'

export type Controls={army:number;onDrop:(next:State,unit:number,id:string)=>void;onInspect:(id:string,unit?:number)=>void}
type Current=Controls & {state:State;disabled:boolean}
type Point={x:number;y:number;rx:number;ry:number}

export function destinations(s:State,unit:number){
 const options=new Map<string,string>()
 if(unit===0){
   for(const [id,path] of groundRoutes(s))if(path.length)options.set(id,path.length+' moves')
 }else{
   const a=s.realm.armies.find(v=>v.id===unit)
   if(!a)return options
   const {q,r}=tileById(a.tile,s)!
   for(const [dx,dy] of [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]){
     const id=`${q+dx},${r+dy}`,next=march(s,a,id)
     if(typeof next==='string')continue
     options.set(id,next.troops<s.troops?'Capture · −10 troops':tileById(id,s)?.terrain==='ridge'?'2 moves':'1 move')
   }
 }
 return options
}

export function dropUnit(s:State,unit:number,id:string){
 if(unit===0)return moveScout(s,id)
 const a=s.realm.armies.find(v=>v.id===unit)
 if(!a)return s
 const next=march(s,a,id)
 return typeof next==='string'?s:next
}

export function unitDrag(host:HTMLElement,current:()=>Current,project:(id:string)=>Point){
 const board=host.closest('main')!
 let cancel=()=>{}
 function start(e:PointerEvent){
   const {state:s,disabled,army,onInspect}=current()
   if(disabled||!e.isPrimary||e.button!==0)return
   const el=e.target as HTMLElement,handle=el.closest<HTMLElement>('[data-unit]')
   if(!handle&&!host.contains(el))return
   let id=handle?.dataset.tile
   if(!id){
     id=[s.scout.tile,...s.realm.armies.map(a=>a.tile)].find(key=>{
       const p=project(key)
       return Math.hypot((e.clientX-p.x)/p.rx,(e.clientY-p.y)/p.ry)<.75
     })
   }
   if(!id)return
   const stack=occupants(s,id)
   const explicit=handle?.dataset.unit
   const chosen=stack.companies.find(a=>a.id===army)
   const unit=explicit&&explicit!=='army'?Number(explicit):
     explicit!=='army'&&stack.pioneer?0:chosen?.id??(stack.companies.length===1?stack.companies[0].id:undefined)
   e.preventDefault();e.stopPropagation()
   cancel()
   board.setPointerCapture(e.pointerId)
   const overlay=document.createElement('div'),ghost=document.createElement('span')
   overlay.className='drop-layer';ghost.className='drag-chip'
   const targets=unit===undefined?[]:[...destinations(s,unit)].map(([key,label])=>{
     const p=project(key),node=document.createElement('i')
     Object.assign(node.style,{left:p.x+'px',top:p.y+'px',width:p.rx*2+'px',height:p.ry*2+'px'})
     overlay.append(node)
     return {key,label,p,node}
   })
   let dragging=false,hover:typeof targets[number]|undefined
   function move(ev:PointerEvent){
     if(ev.pointerId!==e.pointerId)return
     if(!dragging&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<6)return
     if(!dragging){
       dragging=true;board.classList.add('moving-unit');overlay.append(ghost);document.body.append(overlay)
     }
     hover?.node.classList.remove('accept')
     hover=targets.find(({p})=>{
       const x=Math.abs(ev.clientX-p.x)/p.rx,y=Math.abs(ev.clientY-p.y)/p.ry
       return x<=1&&y+x/2<=1
     })
     hover?.node.classList.add('accept')
     ghost.style.left=ev.clientX+'px';ghost.style.top=ev.clientY+'px'
     ghost.textContent=unit===undefined?'Choose a company':(unit?'Company '+unit:'Pioneer')+' · '+(hover?.label??(targets.length?'Drop on a highlighted tile':'No moves available'))
   }
   const stop=new AbortController(),opts={signal:stop.signal}
   cancel=()=>{
     stop.abort();overlay.remove();board.classList.remove('moving-unit')
     if(board.hasPointerCapture(e.pointerId))board.releasePointerCapture(e.pointerId)
   }
   board.addEventListener('pointermove',move,opts)
   board.addEventListener('pointerup',ev=>{
     if(ev.pointerId!==e.pointerId)return
     move(ev);cancel()
     if(current().state!==s||current().disabled)return
     if(!dragging||unit===undefined){onInspect(id!,unit);return}
     if(hover)current().onDrop(dropUnit(s,unit,hover.key),unit,hover.key)
   },opts)
   board.addEventListener('lostpointercapture',cancel,opts)
   board.addEventListener('pointercancel',cancel,opts)
   window.addEventListener('blur',cancel,opts)
   window.addEventListener('keydown',ev=>{if(ev.key==='Escape')cancel()},opts)
   window.addEventListener('wheel',ev=>{ev.preventDefault();ev.stopPropagation()},{...opts,capture:true,passive:false})
 }
 board.addEventListener('pointerdown',start,true)
 return ()=>{cancel();board.removeEventListener('pointerdown',start,true)}
}
