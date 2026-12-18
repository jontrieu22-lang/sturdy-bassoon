import {bounds,onMap} from './worldSize'
import {canWalk,distance,hexSteps,influence,rivalLand,tileById,type State,type Tile} from './game'
import {pioneer,type Pioneer,type StewardAssignment} from './pioneers'
import {siteDefenders,siteKinds} from './resourceSites'

export const areas={any:'Anywhere',frontier:'Outside borders',controlled:'Inside borders'}
export function validAssignment(s:State,o:StewardAssignment){
 return !!o&&['claim','explore'].includes(o.task)&&typeof o.center==='string'&&
   Array.isArray(s.explored)&&s.explored.includes(o.center)&&!!tileById(o.center,s)&&
   Number.isInteger(o.radius)&&o.radius>=1&&o.radius<=bounds(s).size&&
   (o.kind==='any'||siteKinds.includes(o.kind))&&Object.hasOwn(areas,o.area)
}
export function setPioneerOrder(s:State,unit:number,order:'manual'|'marshal'|StewardAssignment){
 if(!pioneer(s,unit)||s.battle||s.incoming?.length||s.campaign.result)return s
 if(order!=='manual'&&order!=='marshal'&&!validAssignment(s,order))return s
 const n=structuredClone(s),p=pioneer(n,unit)!
 p.auto=order!=='manual'
 if(order==='marshal')delete p.steward
 else if(order!=='manual')p.steward={...order}
 return n
}

// Search the charted map in walking order. Choose the nearest eligible site
// before scouting for more. Never inspect a hidden tile's terrain or contents.
export function stewardRoute(s:State,p:Pioneer,order:StewardAssignment,reserved:Set<string>){
 const known=new Set(s.explored),center=tileById(order.center,s)!,start=tileById(p.tile,s)!
 const inside=(t:Tile)=>distance(t,center)<=order.radius
 const claim=order.task==='claim'
 const match=(t:Tile)=>claim&&s.resourceSites[t.id]&&(order.kind==='any'||order.kind===s.resourceSites[t.id])&&
   !s.claims.includes(t.id)&&!rivalLand(s,t)&&!siteDefenders(s,t.id)&&
   (order.area==='any'||influence(s,t)===(order.area==='controlled'))
 const previous=new Map<string,string>([[p.tile,'']])
 const pathTo=(id:string)=>{
   const path:string[]=[]
   for(let key=id;key!==p.tile;key=previous.get(key)!)path.push(key)
   return path.reverse().slice(0,p.moves)
 }
 let frontier:string|undefined,best=-Infinity
 for(const [id] of previous){
   const t=tileById(id,s)!,within=inside(t)
   if(within&&!reserved.has(id)){
     if(match(t))return {path:pathTo(id),target:id}
     if(id!==p.tile&&(!claim||order.area!=='controlled')){
       let fresh=0
       for(let q=t.q-2;q<=t.q+2;q++)for(let r=t.r-2;r<=t.r+2;r++){
         if(onMap(s,q,r)&&distance(t,{q,r})<=2&&distance(center,{q,r})<=order.radius&&!known.has(q+','+r))fresh++
       }
       const score=fresh-Math.ceil(distance(start,t)/p.moves)
       if(fresh&&score>best){frontier=id;best=score}
     }
   }
   for(const [dq,dr] of hexSteps){
     const key=(t.q+dq)+','+(t.r+dr)
     if(!known.has(key)||previous.has(key))continue
     const next=tileById(key,s)!
     // Travel from outside the search area is allowed until we enter it.
     if((within&&!inside(next))||!canWalk(s,next))continue
     previous.set(key,id)
   }
 }
 if(frontier)return {path:pathTo(frontier)}
}
