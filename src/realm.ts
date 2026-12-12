import {breakPact,commander,expenses,forceAt,healCost,promote,roadBonus,veteran} from './campaign'
import {localEconomy} from './townCity'
import {seededRandom} from './random'
import {kinds,companyRoster,recordLosses} from './roster'
import {maintenance,protectedByCheckpoint,built,CAPITAL,distance,tileById,world,visibleTiles,type State} from './game'
export const branches=[
 [['Agriculture','+15 food per turn'],['Metallurgy','+12 materials per turn'],['Steam power','Unlock the market and faster marches'],['Mass production','+25 materials per turn'],['Automation','+30 gold per turn']],
 [['Organized militia','Unlock separate companies'],['Professional armies','Unlock veteran commanders'],['Mechanization','+1 march range'],['Armored divisions','+40% strength'],['Autonomous machinery','+50% strength']],
 [['Mathematics','+8 knowledge per turn'],['Chemistry','+15 food per turn'],['Electricity','+40 power capacity'],['Computing','+20 knowledge per turn'],['Recovered AI','+40 gold per turn']]
]
export const stages=['Village','Township','Industrial city','Metropolis','Imperial capital']
export type Army={commander?:number,experience?:number[],supply?:number,casualties?:import("./battle").Role[],roadMove?:number,marchCredit?:number,roster?:import("./battle").Role[],id:number,tile:string,count:number,spent:number,heavy:boolean,leader:boolean}
export function realm(){return {villages:{} as Record<string,Village>,frontier:{} as Record<string,string>,gold:120,farm:0,market:false,levels:[0,0,0],cities:[] as string[],armies:[] as Army[],serial:1}}
export type Realm=ReturnType<typeof realm>
export const stage=(s:State)=>Math.min(4,s.factory-1+Number(s.realm.market))
export const goldRate=(s:State)=>{
 const {wages,administration,trade}=expenses(s)
 return 16+trade-wages-administration+Object.values(s.realm.villages).reduce((sum,v)=>sum+(v.status==="Claimed"&&v.level?localEconomy(v).gold:0),0)+6*Object.values(s.realm.villages).filter(v=>v.status==='Subjugated').length+(built(s,4)?20:0)+15*Number(s.realm.market)+20*s.realm.cities.length+30*Number(s.realm.levels[0]>=5)+40*Number(s.realm.levels[2]>=5)-Math.ceil(s.troops/25)-maintenance*s.outposts.length
}
export const reserve=(s:State)=>s.troops-s.realm.armies.reduce((n,a)=>n+a.count,0)
// Sixth-AP ticks represent half and third turns without floating-point drift.
export function marchRate(s:State,a:Pick<Army,'count'|'heavy'>){
 const size=a.count
 const tier=size<=20?0:size<=40?1:size<=60?2:size<=100?3:size<=150?4:5
 const rates=a.heavy?[12,12,6,3,2,2]:[24,18,12,6,3,2]
 const tech=Number(s.realm.levels[0]>=3)+Number(s.realm.levels[1]>=3)
 return rates[tier]+tech*(rates[tier]<6?1:6)
}
function credit(s:State,a:Army){
 const rate=marchRate(s,a)
 return rate>6?rate:a.marchCredit??(rate===6?6:0)
}
export const speed=(s:State,a:Army)=>Math.floor(credit(s,a)/6)+(a.roadMove??0)
export function refreshMarch(s:State,a:Army){
 const rate=marchRate(s,a)
 if(rate<=6)a.marchCredit=Math.min(12,Math.max(0,credit(s,a)-6*a.spent)+rate)
 else delete a.marchCredit
 a.roadMove=roadBonus(s,a.tile)
 a.spent=0
}
export function mobility(s:State,a:Army){
 const rate=marchRate(s,a),left=Math.max(0,speed(s,a)-a.spent)
 const turns=Math.ceil((6-Math.max(0,credit(s,a)-6*a.spent))/rate)
 return left+' AP'+(rate<=6&&!left?' · +1 in '+turns+' turn'+(turns===1?'':'s'):'')
}
export function pace(s:State,a:Pick<Army,'count'|'heavy'>){
 const rate=marchRate(s,a)
 return rate>=6?rate/6+' AP/turn':rate===2||rate===3?'1 AP every '+6/rate+' turns':rate+'/6 AP/turn'
}
export const strength=(s:State,a:Army)=>Math.floor(a.count*(protectedByCheckpoint(s,a.tile)?1.1:1)*(1+veteran(a)*.1+.15*Number(commander(a)===1)+.35*Number(a.heavy)+.2*Number(a.leader)+.4*Number(s.realm.levels[1]>=4)+.5*Number(s.realm.levels[1]>=5)))
export function study(s:State,b:number){
 const l=s.realm.levels[b],cost=40+l*30
 if(l===undefined||l>=5||s.stock.data<cost||s.realm.gold<10)return s
 const n=structuredClone(s);n.realm.levels[b]++;n.stock.data-=cost;n.realm.gold-=10;return n
}
export function march(s:State,a:Army,id:string){
 const t=tileById(id,s)
 if(!t||!s.explored.includes(id))return 'Scout this hex first'
 if(distance(tileById(a.tile,s)!,t)!==1)return 'Select an adjacent hex'
 if(forceAt(s,id))return 'Enemy company present'
 if(t.terrain==='water')return 'Water blocks the march'
 if(s.realm.villages[id]?.status==='Neutral')return 'Choose how to engage this village'
 const cost=t.terrain==='ridge'?2:1
 if(a.spent+cost>speed(s,a))return 'Insufficient movement'
 const enemy=t.rival&&!s.realm.cities.includes(id)&&t.name
 if(enemy&&strength(s,a)<60)return 'Requires 60 strength'
 const n=structuredClone(s),unit=n.realm.armies.find(u=>u.id===a.id)!
 unit.tile=id;unit.spent+=cost
 if(enemy){breakPact(n,id);promote(unit);recordLosses(unit,companyRoster(unit).slice(0,-10));n.troops-=10;n.realm.cities.push(id);for(const [key,owner] of Object.entries(n.realm.frontier))if(owner===id)delete n.realm.frontier[key]}
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 return n
}

export type Village={specialization?:number,trade?:boolean,protected?:boolean,trust?:number,raids?:number,patron?:string,city?:import("./townCity").TownCity,road?:string[],level?:number,raidTurns?:number,specialty?:import("./battle").Role,recruits?:number,yard?:boolean,depot?:boolean,name:string,defense:number,status:'Neutral'|'Claimed'|'Subjugated'|'Raided'}
export function populate(s:State){
 const names=['Hearth','Plover','Brindle','Cairn','Sable','Fallow','Talus','Rook','Wick','Thorn','Glade','Briar','Pearl','Cove','Knoll','Moor','Vale','Gale']
 const home=tileById(CAPITAL,s)!
 const candidates=world(s).filter(t=>!t.rival&&!t.resource&&!t.name&&t.terrain==='waste'&&distance(home,t)>=3&&!s.outposts.includes(t.id)&&!s.jobs.some(j=>j.tile===t.id)&&!s.realm.armies.some(a=>a.tile===t.id))
 const score=(t:{q:number,r:number})=>Math.sin(s.seed+t.q*133+t.r*733)
 const near=candidates.filter(t=>distance(home,t)===3)
 const first=near[s.seed%near.length]
 const sites=first?[first]:[]
 for(const t of candidates.sort((a,b)=>score(a)-score(b))){
   if(sites.length>=names.length)break
   if(distance(home,t)<6||sites.some(v=>distance(v,t)<6))continue
   sites.push(t)
 }
 const roll=seededRandom(s.seed ^ 0x56494c4c)
 sites.forEach((t,i)=>s.realm.villages[t.id]={name:names[i],specialty:kinds[Math.floor(roll()*kinds.length)],defense:i?16+((s.seed+t.q+t.r)%21):15,status:'Neutral'})
}
export const outcomes={
 Claimed:'Claim · town upgrades, local recruits, +12 food per turn and permanent control',
 Subjugated:'Subjugate · +6 gold per turn in tribute',
 Raided:'Raid · 75 gold now, recover in 10 turns'
} as const
export function settleVillage(s:State,id:string,choice:keyof typeof outcomes){
 const village=s.realm.villages[id]
 breakPact(s,village.patron)
 village.status=choice
 village.trade=false;village.protected=false;village.trust=0;delete village.patron
 if(choice==='Raided')village.raids=(village.raids??0)+1
 if(choice==='Raided'){
   s.realm.gold+=75
   village.raidTurns=10
 }
}
export function attackReason(s:State,id:string,a?:Army){
 const v=s.realm.villages[id]
 if(!v||v.status!=='Neutral'||!s.explored.includes(id))return 'Unavailable'
 if(!a||distance(tileById(a.tile,s)!,tileById(id,s)!)!==1)return 'Move a company next to the village.'
 if(a.spent>=speed(s,a))return 'No movement left this turn.'
 if(strength(s,a)<v.defense||a.count<=3)return 'Company too weak.'
 return null
}
export function confront(s:State,id:string,unit:number,choice:keyof typeof outcomes){
 const a=s.realm.armies.find(u=>u.id===unit)
 if(!a||attackReason(s,id,a))return s
 const n=structuredClone(s),v=n.realm.villages[id],company=n.realm.armies.find(u=>u.id===unit)!
 recordLosses(company,companyRoster(company).slice(0,-3));n.troops-=3;company.spent++
 promote(company)
 settleVillage(n,id,choice)
 if(choice==='Claimed')company.tile=id
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 n.log=[v.name+' · '+choice+' · 3 troops lost',...n.log].slice(0,30)
 return n
}

export function canRecover(s:State,a:Army){
 return a.tile===CAPITAL||s.realm.cities.includes(a.tile)||s.realm.villages[a.tile]?.status==='Claimed'
}
export function recoverTroops(s:State){
 const messages:string[]=[]
 for(const a of s.realm.armies){
   if(!a.count||!a.casualties?.length||!canRecover(s,a))continue
   const roll=seededRandom(s.seed^Math.imul(s.turn,7919)^Math.imul(a.id,104729))
   const index=Math.floor(roll()*a.casualties.length)
   const cost=healCost(a.casualties[index])
   if(s.stock.materials<cost){messages.push('Company '+a.id+' needs '+cost+' materials for repairs.');continue}
   s.stock.materials-=cost
   const [kind]=a.casualties.splice(index,1)
   if(!a.casualties.length)delete a.casualties
   const roster=companyRoster(a),at=roster.lastIndexOf(kind)
   a.experience?.splice(at<0?roster.length:at+1,0,0)
   roster.splice(at<0?roster.length:at+1,0,kind)
   a.roster=roster
   a.count++
   s.troops++
   messages.push('Company '+a.id+' recovered 1 '+({line:'musketeer',rider:'cavalry rider',battery:'artillery troop'})[kind]+'.')
 }
 return messages
}
