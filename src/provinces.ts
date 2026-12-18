import type {State} from './game'
import {specialized} from './strategy'
import type {Army,Village} from './realm'

// A surviving installation works as soon as its village is held. The ordinary
// building inside it becomes usable, staffable and upgradeable at township rank.
export const installations={
 arsenal:{region:'Iron March',name:'Old arsenal',symbol:'⚙',materials:12,gold:0,knowledge:0,building:1,plot:2,training:1},
 mint:{region:'Gilt Vale',name:'Imperial mint',symbol:'◆',materials:0,gold:5,knowledge:0,building:3,plot:5,training:0},
 relay:{region:'Signal Reach',name:'Relay tower',symbol:'✧',materials:0,gold:0,knowledge:6,building:2,plot:6,training:0}
}
export type Installation=keyof typeof installations
export const industries=Object.keys(installations) as Installation[]
export const estate=(v?:Village)=>v?.installation?installations[v.installation]:undefined

export function bonusText(asset:typeof installations[Installation]){
 if(asset.materials)return '+'+asset.materials+' materials'
 if(asset.gold)return '+'+asset.gold+' gold'
 return '+'+asset.knowledge+' knowledge'
}

export const factions=[
 {home:'19,20',name:'Redridge',color:'#ff7960',style:'Expansionist',income:7,size:30,prize:'arsenal',
  doctrine:'Races for independent villages and arsenals. Cavalry target checkpoints.',
  legacy:'Riding academy',reward:'+1 training in Ironhaven'},
 {home:'33,14',name:'Brasswatch',color:'#ffd162',style:'Isolationist',income:10,size:22,prize:'mint',
  doctrine:'Holds a six-hex border around its capital. Hunts for mints and counters nearby intruders.',
  legacy:'Customs house',reward:'+8 gold per turn'},
 {home:'36,26',name:'Cinderhold',color:'#f394d1',style:'Industrial',income:8,size:36,prize:'relay',
  doctrine:'Produces 12 extra materials per turn. Targets foundries, mines and arsenals.',
  legacy:'Blast furnaces',reward:'+24 materials per turn'},
 {home:'22,37',name:'Glassport',color:'#75dfaf',style:'Technologist',income:9,size:25,prize:'relay',
  doctrine:'Seeks relays and knowledge deposits. Gains an extra training point from turn 12.',
  legacy:'Royal archive',reward:'+12 knowledge per turn'},
 {home:'14,31',name:'Westforge',color:'#b99cff',style:'Opportunist',income:8,size:30,prize:'arsenal',
  doctrine:'Targets weakened empires and undefended capitals. A field army at home discourages an invasion.',
  legacy:'Quartermaster corps',reward:'+20 food per turn'}
] as const
// The location of a capital doubles as its permanent save ID.
const classic=['5,7','43,12','37,43'].map((home,i)=>({...factions[i],home}))
const quick=['21,22','33,20','22,33'].map((home,i)=>({...factions[i],home}))
export const empires=(s:{rivalWars?:boolean,compact?:boolean})=>s.compact?quick:s.rivalWars?factions:classic
export const factionAt=(id:string)=>factions.find(f=>f.home===id)??quick.find(f=>f.home===id)??classic.find(f=>f.home===id)
export const capitalHeld=(s:State,i:number)=>s.realm.cities.includes(s.campaign.rivals[i]?.home)
export const controller=(s:State,home:string)=>s.campaign.rivals.find(r=>r.home===home)?.overlord??home
// A besieged capital loses one defending unit per six points of damage.
export const siegeLimit=36
// Defeating a legion exposes its home until the existing recruitment pause ends.
export function exposedUntil(s:State,id:string){
 const r=s.campaign.rivals.find(r=>r.home===id)
 if(!r?.rebuildUntil||r.rebuildUntil<=s.turn||r.overlord||s.realm.cities.includes(id))return
 return r.rebuildUntil-1
}
export function counterattacks(s:State){
 return s.campaign.rivals.flatMap(r=>{
   const through=exposedUntil(s,r.home)
   return through&&!r.pact?[{home:r.home,name:factionAt(r.home)!.name,through}]:[]
 }).sort((a,b)=>a.through-b.through)
}
export function bombardment(s:State,a?:Army){
 return specialized(s,'artillery')&&!!a?.roster?.includes('battery')
}
export function garrison(s:State,id:string,a?:Army){
 const damage=s.campaign.rivals.find(r=>r.home===id)?.siege??0
 const absent=Math.floor(damage/6)+(exposedUntil(s,id)?2:0)+Number(bombardment(s,a))
 return 5*Math.max(3,12-absent)
}
export function frontierPriority(home:string,kind?:string){
 if(!kind)return 0
 const style=factionAt(home)?.style
 if(style==='Expansionist'&&kind==='supplies')return 3
 if(style==='Opportunist'&&kind==='materials')return 4
 if((style==='Isolationist'||style==='Technologist')&&kind==='data')return 3
 if(style==='Industrial')return kind==='foundry'?4:kind==='materials'?3:1
 return 1
}
