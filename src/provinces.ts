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
 {home:'5,7',name:'Redridge',style:'Expansionist',income:7,size:30,prize:'arsenal',
  doctrine:'Fast cavalry cut checkpoints. Redridge seeks food and arsenals.',
  legacy:'Riding academy',reward:'+1 training in Ironhaven'},
 {home:'43,12',name:'Brasswatch',style:'Mercantile',income:10,size:22,prize:'mint',
  doctrine:'Mixed legions block roads. Brasswatch seeks mints and knowledge deposits.',
  legacy:'Customs house',reward:'+8 gold per turn'},
 {home:'37,43',name:'Cinderhold',style:'Industrial',income:8,size:36,prize:'relay',
  doctrine:'Sappers and artillery seize industry. Cinderhold seeks foundries and relays.',
  legacy:'Blast furnaces',reward:'+24 materials per turn'}
] as const
export const capitalHeld=(s:State,i:number)=>s.realm.cities.includes(factions[i].home)
export function frontierPriority(home:string,kind?:string){
 if(!kind)return 0
 if(home===factions[0].home&&kind==='supplies')return 3
 if(home===factions[1].home&&kind==='data')return 3
 if(home===factions[2].home)return kind==='foundry'?4:kind==='materials'?3:1
 return 1
}
