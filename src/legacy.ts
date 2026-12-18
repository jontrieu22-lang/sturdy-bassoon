import {recoverBlueprint} from './research'
import {levelAt} from './development'
import {pioneer} from './pioneers'
import {bounds,onMap} from './worldSize'
import {cityPlans,CAPITAL,distance,tileById,world,type State,type Tile} from './game'
import {seededRandom} from './random'
import {companyUnits} from './roster'
import type {Army} from './realm'

export const relics={
 'Glass Meridian':{
  clue:'A tram bell rings under a silent skyline.',
  story:'Beneath the glass towers, a civic archive still answers questions. Its memory banks could also be sold.',
  action:'Reconnect the archive',cost:180,benefit:'+10 knowledge every turn',salvage:'Sell the memory banks · +100 gold'
 },
 'Titan Works':{
  clue:'Iron dust falls like snow near a buried turbine.',
  story:'The old assembly line still holds pressure. Feed it steel to restart the presses or dismantle them for parts.',
  action:'Restart the presses',cost:220,benefit:'+5 production every turn in Ironhaven',salvage:'Strip the presses · +240 materials'
 },
 'Last Relay':{
  clue:'Someone is tapping a cavalry muster code on the old wire.',
  story:'The Ninth Lancers have guarded this signal tower since the collapse. Their walkers need new joints before they can ride.',
  action:'Refit the Ninth Lancers',cost:150,benefit:'Ninth Lancers · Veteran Iron Couriers · 50 XP, normal upkeep',salvage:'Take the supply train · +180 food and 45 gold'
 }
}
export type Relic=keyof typeof relics
export function isRelic(name?:string):name is Relic{return !!name&&Object.hasOwn(relics,name)}
export type Entry={turn:number,title:string,detail:string,tile:string,company?:number,rival?:string}
export type Legacy={
 events:Entry[]
 sites:Record<string,{name:Relic,restored:boolean}>
 treaties:Record<string,number>
}
export function remember(s:State,entry:Omit<Entry,'turn'>){
 if(!s.legacy)return
 s.legacy.events.unshift({...entry,turn:s.turn})
}
export function reachableLand(s:State){
 // Flood the tile array directly. Map generation runs this pass both before
 // and after villages are placed, so avoid parsing coordinates per neighbor.
 const {min,size}=bounds(s),tiles=world(s),queue=[tileById(CAPITAL,s)!],accessible=new Set([CAPITAL])
 const directions=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
 for(const {q,r} of queue){
   for(const [x,y] of directions){
     if(!onMap(s,q+x,r+y))continue
     const t=tiles[(r+y-min)*size+q+x-min]
     if(t.terrain==='water'||t.rival||accessible.has(t.id)||s.realm.villages[t.id])continue
     accessible.add(t.id)
     queue.push(t)
   }
 }
 return accessible
}
const relicBands=(s:State)=>s.compact?[[4,5],[6,8],[9,11]]:[[5,7],[10,14],[17,23]]
export function seedLegacy(s:State){
 if(s.legacy)return
 s.legacy={events:[],sites:{},treaties:{}}
 if(!s.frontierMap)return
 const home=tileById(CAPITAL,s)!
 // Only place landmarks on a landmass reachable on foot. Leave existing finds and explored land intact.
 const accessible=reachableLand(s)
 const unavailable=new Set([...s.explored,...s.outposts,...s.extractors,...s.jobs.map(j=>j.tile),...s.campaign.forces.map(f=>f.tile)])
 const candidates=world(s).filter(t=>accessible.has(t.id)&&!unavailable.has(t.id)&&t.terrain==='waste'&&!t.resource&&!t.name&&!s.campaign.sites[t.id])
 const random=seededRandom(s.seed^0xbe11)
 const names=Object.keys(relics) as Relic[]
 for(const [min,max] of relicBands(s)){
   const band=candidates.filter(t=>distance(home,t)>=min&&distance(home,t)<=max)
   if(!band.length)continue
   const site=band[Math.floor(random()*band.length)]
   s.campaign.sites[site.id]=names.splice(Math.floor(random()*names.length),1)[0]
 }
}
export function bearing(from:Tile,to:Tile){
 const dy=to.r-from.r,dx=to.q-from.q+dy/2
 const angle=Math.round(Math.atan2(dy*.866,dx)*4/Math.PI)
 return ['east','southeast','south','southwest','west','northwest','north','northeast'][(angle+8)%8]
}
export function signal(s:State){
 const home=tileById(CAPITAL,s)!
 for(const [id,name] of Object.entries(s.campaign.sites)){
   if(!isRelic(name)||s.explored.includes(id))continue
   const t=tileById(id,s)!,range=distance(home,t)
   const band=relicBands(s).find(([min,max])=>range>=min&&range<=max)
   return {direction:bearing(home,t),band:band?.join('–')??String(range),clue:relics[name].clue}
 }
}
export function restored(s:State,name:Relic){
 return Object.values(s.legacy?.sites??{}).some(r=>r.name===name&&r.restored)
}
export function resolveRelic(s:State,id:string,restore:boolean,unit=0){
 const p=pioneer(s,unit)
 const name=s.campaign.sites[id]
 if(!isRelic(name)||!s.legacy||s.legacy.sites[id]||s.battle||s.campaign.result||
    !s.explored.includes(id)||p?.tile!==id||p.moves<1||s.campaign.forces.some(f=>f.tile===id))return s
 const spec=relics[name]
 if(restore&&s.stock.materials<spec.cost)return s
 const n=structuredClone(s)
 pioneer(n,unit)!.moves--
 delete n.campaign.sites[id]
 n.legacy!.sites[id]={name,restored:restore}
 let company:number|undefined
 if(restore){
   n.stock.materials-=spec.cost
   if(name==='Last Relay'){
     company=n.realm.serial++
     n.realm.armies.push({id:company,tile:id,count:5,roster:Array(5).fill('rider'),experience:Array(5).fill(50),
       honors:Array.from({length:5},()=>({nickname:'Ninth Lancers'})),spent:0,heavy:false,leader:false})
     n.troops+=5
   }
 }else if(name==='Titan Works')n.stock.materials+=240
 else if(name==='Glass Meridian')n.realm.gold+=100
 else {n.stock.supplies+=180;n.realm.gold+=45}
 const detail=(restore?spec.benefit:spec.salvage)+recoverBlueprint(n,'anomaly')
 remember(n,{title:name+(restore?' restored':' salvaged'),detail,tile:id,company})
 n.log=[name+' · '+detail,...n.log].slice(0,30)
 return n
}

export function skyline(s:State){
 const completed=s.city.progress.filter((_,i)=>levelAt(s.city,cityPlans,i)).length
 return Math.min(4,Math.floor(completed/2)+s.factory-1+Number(s.realm.market))
}
export function recordVeterans(s:State,before:Army,after:Army|undefined,tile:string){
 const names=(a?:Army)=>a?companyUnits(a).filter(u=>u.xp>=50&&u.nickname).map(u=>u.nickname!):[]
 const survivors=names(after)
 for(const name of names(before)){
   const i=survivors.indexOf(name)
   if(i>=0)survivors.splice(i,1)
   else remember(s,{title:name+' fell',detail:'Lost while serving in Company '+before.id+'.',tile,company:before.id})
 }
 for(const name of survivors)remember(s,{title:name+' earned a name',detail:'Promoted to Veteran in Company '+before.id+'.',tile,company:before.id})
}
