import {maintenance,protectedByCheckpoint,built,CAPITAL,distance,tileById,world,visibleTiles,type State} from './game'
export const branches=[
 [['Agriculture','+15 food per turn'],['Metallurgy','+12 materials per turn'],['Steam power','Unlock the market and faster marches'],['Mass production','+25 materials per turn'],['Automation','+30 gold per turn']],
 [['Organized militia','Unlock separate companies'],['Professional armies','Unlock veteran commanders'],['Mechanization','+1 march range'],['Armored divisions','+40% strength'],['Autonomous machinery','+50% strength']],
 [['Mathematics','+8 knowledge per turn'],['Chemistry','+15 food per turn'],['Electricity','+40 power capacity'],['Computing','+20 knowledge per turn'],['Recovered AI','+40 gold per turn']]
]
export const stages=['Village','Township','Industrial city','Metropolis','Imperial capital']
export type Army={id:number,tile:string,count:number,spent:number,heavy:boolean,leader:boolean}
export function realm(){return {gold:120,farm:0,market:false,levels:[0,0,0],cities:[] as string[],armies:[] as Army[],serial:1}}
export type Realm=ReturnType<typeof realm>
export const stage=(s:State)=>Math.min(4,s.factory-1+Number(s.realm.market))
export const goldRate=(s:State)=>16+(built(s,4)?20:0)+15*Number(s.realm.market)+20*s.realm.cities.length+30*Number(s.realm.levels[0]>=5)+40*Number(s.realm.levels[2]>=5)-Math.ceil(s.troops/25)-maintenance*s.outposts.length
export const reserve=(s:State)=>s.troops-s.realm.armies.reduce((n,a)=>n+a.count,0)
export const speed=(s:State,a:Army)=>(a.heavy?2:4)+Number(s.realm.levels[0]>=3)+Number(s.realm.levels[1]>=3)
export const strength=(s:State,a:Army)=>Math.floor(a.count*(protectedByCheckpoint(s,a.tile)?1.1:1)*(1+.35*Number(a.heavy)+.2*Number(a.leader)+.4*Number(s.realm.levels[1]>=4)+.5*Number(s.realm.levels[1]>=5)))
export function study(s:State,b:number){
 const l=s.realm.levels[b],cost=40+l*30
 if(l===undefined||l>=5||s.stock.data<cost||s.realm.gold<10)return s
 const n=structuredClone(s);n.realm.levels[b]++;n.stock.data-=cost;n.realm.gold-=10;return n
}
export function march(s:State,a:Army,id:string){
 const t=tileById(id,s)
 if(!t||!s.explored.includes(id))return 'Scout this hex first'
 if(distance(tileById(a.tile,s)!,t)!==1)return 'Select an adjacent hex'
 if(t.terrain==='water')return 'Water blocks the march'
 const cost=t.terrain==='ridge'?2:1
 if(a.spent+cost>speed(s,a))return 'Insufficient movement'
 const enemy=t.rival&&!s.realm.cities.includes(id)&&t.name
 if(enemy&&strength(s,a)<60)return 'Requires 60 strength'
 const n=structuredClone(s),unit=n.realm.armies.find(u=>u.id===a.id)!
 unit.tile=id;unit.spent+=cost
 if(enemy){unit.count-=10;n.troops-=10;n.realm.cities.push(id)}
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 return n
}
