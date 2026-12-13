import type {State} from './game'
import type {Village} from './realm'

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
  doctrine:'Fast cavalry cut checkpoints. Redridge seeks food and arsenals.',
  legacy:'Riding academy',reward:'+1 training in Ironhaven'},
 {home:'33,14',name:'Brasswatch',color:'#ffd162',style:'Mercantile',income:10,size:22,prize:'mint',
  doctrine:'Mixed legions block roads. Brasswatch seeks mints and knowledge deposits.',
  legacy:'Customs house',reward:'+8 gold per turn'},
 {home:'36,26',name:'Cinderhold',color:'#f394d1',style:'Industrial',income:8,size:36,prize:'relay',
  doctrine:'Sappers and artillery seize industry. Cinderhold seeks foundries and relays.',
  legacy:'Blast furnaces',reward:'+24 materials per turn'},
 {home:'22,37',name:'Glassport',color:'#75dfaf',style:'Scholars',income:9,size:25,prize:'relay',
  doctrine:'Mobile columns race for relays and knowledge deposits.',
  legacy:'Royal archive',reward:'+12 knowledge per turn'},
 {home:'14,31',name:'Westforge',color:'#b99cff',style:'Militarists',income:8,size:30,prize:'arsenal',
  doctrine:'Siege columns target arsenals, ore and lightly defended capitals.',
  legacy:'Quartermaster corps',reward:'+20 food per turn'}
] as const
// The location of a capital doubles as its permanent save ID.
const classic=['5,7','43,12','37,43'].map((home,i)=>({...factions[i],home}))
export const empires=(s:{rivalWars?:boolean})=>s.rivalWars?factions:classic
export const factionAt=(id:string)=>factions.find(f=>f.home===id)??classic.find(f=>f.home===id)
export const capitalHeld=(s:State,i:number)=>s.realm.cities.includes(s.campaign.rivals[i]?.home)
export const controller=(s:State,home:string)=>s.campaign.rivals.find(r=>r.home===home)?.overlord??home
// A besieged capital loses one defending unit per six points of damage.
export const siegeLimit=36
export function garrison(s:State,id:string){
 const damage=s.campaign.rivals.find(r=>r.home===id)?.siege??0
 return 60-5*Math.floor(damage/6)
}
export function frontierPriority(home:string,kind?:string){
 if(!kind)return 0
 const empire=factionAt(home)
 if(empire)home=empire.home
 if(home===factions[0].home&&kind==='supplies')return 3
 if(home===factions[4].home&&kind==='materials')return 4
 if((home===factions[1].home||home===factions[3].home)&&kind==='data')return 3
 if(home===factions[2].home)return kind==='foundry'?4:kind==='materials'?3:1
 return 1
}
