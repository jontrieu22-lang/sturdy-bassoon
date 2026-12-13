import {output} from './development'
import {civiliansAt,changePopulation,replacements} from './manpower'
import {skyline,remember,recordVeterans} from './legacy'
import {assessment} from './tax'
import {hasTechnology,startDiscovery,researchChoices,legacyBranches} from './research'
import {initiative,conquerCapital,breakPact,commander,expenses,forceAt,healCost,promote,roadBonus,veteran} from './campaign'
import {localEconomy} from './townCity'
import {seededRandom} from './random'
import {numberRecruits,replacementFood,effectiveness,kinds,companyUnits,companyRoster,recordLosses,healAmount} from './roster'
import {civicPlans,maintenance,protectedByCheckpoint,built,CAPITAL,distance,tileById,world,visibleTiles,type State} from './game'
export const stages=['Village','Township','Industrial city','Metropolis','Imperial capital']
export type Army={honors?:(import("./experience").Honors|null)[],wounds?:number[],squadNames?:Partial<Record<import("./battle").Role,string[]>>,walker?:boolean,commander?:number,experience?:number[],supply?:number,casualties?:import("./battle").Role[],roadMove?:number,marchCredit?:number,roster?:import("./battle").Role[],id:number,tile:string,count:number,spent:number,heavy:boolean,leader:boolean}
export function realm(){return {villages:{} as Record<string,Village>,frontier:{} as Record<string,string>,gold:100,farm:0,market:false,levels:[0,0,0],cities:[] as string[],armies:[] as Army[],serial:1}}
export type Realm=ReturnType<typeof realm>
export const stage=skyline
export function ledger(s:State){
 const {wages,administration,trade}=expenses(s)
 const villages=Object.values(s.realm.villages)
 const income={
   'Population taxes':assessment(s).gold,
   'Capital revenue':8,
   'District commerce':output(s.city,civicPlans,Math.floor(s.civilians/90)).gold,
   'Trade routes':trade,
   'Village tribute':6*villages.filter(v=>v.status==='Subjugated').length,
   'Town commerce':villages.reduce((sum,v)=>sum+(v.status==='Claimed'&&v.level?localEconomy(v).gold:0),0),
   'Exchange and market':(built(s,4)?10:0)+8*Number(s.realm.market),
   'Trading Post':built(s,5)?5:0,
   'Captured capitals':20*s.realm.cities.length,
   'Technology':30*Number(hasTechnology(s,'automation'))+40*Number(hasTechnology(s,'ai'))
 }
 const costs={'Army wages':wages,'Reserve upkeep':Math.floor(reserve(s)/25),'Checkpoints':maintenance*s.outposts.length,'Administration':administration}
 const sum=(rows:Record<string,number>)=>Object.values(rows).reduce((a,b)=>a+b,0)
 return {income,costs,net:sum(income)-sum(costs)}
}
export const goldRate=(s:State)=>ledger(s).net
export const reserve=(s:State)=>s.troops-s.realm.armies.reduce((n,a)=>n+a.count,0)
// Sixth-AP ticks represent half and third turns without floating-point drift.
export function marchRate(s:State,a:Pick<Army,'count'|'heavy'>){
 const size=a.count
 const tier=size<=20?0:size<=40?1:size<=60?2:size<=100?3:size<=150?4:5
 const rates=a.heavy?[12,12,6,3,2,2]:[24,18,12,6,3,2]
 const tech=Number(hasTechnology(s,'steam'))+Number(hasTechnology(s,'logistics'))
 return rates[tier]+tech*(rates[tier]<6?1:6)
}
function credit(s:State,a:Army){
 const rate=marchRate(s,a)
 return rate>6?rate:a.marchCredit??(rate===6?6:0)
}
export const speed=(s:State,a:Army)=>Math.floor(credit(s,a)/6)+(a.roadMove??0)
// A combined column inherits the most movement spent and only shared bonuses.
export function mergeMovement(s:State,merged:Army,a:Army,b:Army){
 merged.spent=Math.max(a.spent,b.spent)
 merged.roadMove=Math.min(a.roadMove??0,b.roadMove??0)
 delete merged.marchCredit
 if(marchRate(s,merged)<=6){
   // Newly slow columns start on their own schedule. Existing slow columns
   // cannot gain banked movement by absorbing a fresh company.
   const bank=(u:Army)=>marchRate(s,u)<=6?credit(s,u):credit(s,merged)
   merged.marchCredit=Math.min(bank(a),bank(b))
 }
}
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
// Tactical combat applies wounds per strike. Strategic combat uses crew-weighted strength.
export const strength=(s:State,a:Army,tactical=false)=>Math.floor((tactical||!a.wounds?a.count:
 companyUnits(a).reduce((sum,u)=>sum+u.size*effectiveness(u.hp,u.max),0))*(protectedByCheckpoint(s,a.tile)?1.1:1)*(1+(tactical?0:veteran(a)*.1)+.15*Number(commander(a)===1)+.35*Number(a.heavy&&!a.walker)+.6*Number(!!a.walker)+.2*Number(a.leader)+.4*Number(s.realm.levels[1]>=4)+.5*Number(hasTechnology(s,'autonomous'))))
// Legacy API now queues an offered breakthrough instead of buying it instantly.
export function study(s:State,b:number){
 const id=legacyBranches[b]?.find(id=>researchChoices(s).includes(id))
 return id?startDiscovery(s,id):s
}
export function march(s:State,a:Army,id:string){
 const t=tileById(id,s)
 if(!t||!s.explored.includes(id))return 'Scout this hex first'
 if(distance(tileById(a.tile,s)!,t)!==1)return 'Select an adjacent hex'
 if(forceAt(s,id))return 'Enemy company present'
 if(t.terrain==='water'&&!hasTechnology(s,'bridges'))return 'Water blocks the march'
 if(['Neutral','Occupied'].includes(s.realm.villages[id]?.status))return 'Choose how to engage this village'
 const cost=t.terrain==='ridge'&&!hasTechnology(s,'terrain')?2:1
 if(a.spent+cost>speed(s,a))return 'Insufficient movement'
 const enemy=t.rival&&!s.realm.cities.includes(id)&&t.name
 if(enemy&&strength(s,a)*initiative<60*1.15)return 'Requires 60 strength after initiative and city defense'
 const n=structuredClone(s),unit=n.realm.armies.find(u=>u.id===a.id)!
 unit.tile=id;unit.spent+=cost
 if(enemy){
   breakPact(n,id);promote(unit);recordLosses(unit,companyRoster(unit).slice(0,-10));n.troops-=10
   conquerCapital(n,id)
   recordVeterans(n,a,unit,id)
   remember(n,{tile:id,title:t.name+' captured',detail:'Company '+unit.id+' lost 10 troops taking the capital.',company:unit.id,rival:id})
 }
 n.explored=[...new Set([...n.explored,...visibleTiles(n)])]
 return n
}

export type Village={specialization?:number,trade?:boolean,protected?:boolean,trust?:number,raids?:number,patron?:string,city?:import("./townCity").TownCity,road?:string[],level?:number,raidTurns?:number,specialty?:import("./battle").Role,recruits?:number,yard?:boolean,depot?:boolean,name:string,defense:number,status:'Neutral'|'Occupied'|'Claimed'|'Subjugated'|'Raided'}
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
 Claimed:'Claim · town upgrades, local recruits, +12 food per turn while held',
 Subjugated:'Subjugate · +6 gold per turn in tribute',
 Raided:'Raid · 75 gold now, recover in 10 turns'
} as const
export function settleVillage(s:State,id:string,choice:keyof typeof outcomes){
 const village=s.realm.villages[id]
 breakPact(s,village.patron)
 remember(s,{tile:id,title:village.name+' · '+choice,detail:outcomes[choice],rival:village.patron})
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
 if(strength(s,a)*initiative<v.defense||a.count<=3)return 'Company too weak.'
 return null
}
export function confront(s:State,id:string,unit:number,choice:keyof typeof outcomes){
 const a=s.realm.armies.find(u=>u.id===unit)
 if(!a||attackReason(s,id,a))return s
 const n=structuredClone(s),v=n.realm.villages[id],company=n.realm.armies.find(u=>u.id===unit)!
 recordLosses(company,companyRoster(company).slice(0,-3));n.troops-=3;company.spent++
 promote(company)
 recordVeterans(n,a,company,id)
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
 const filled=new Map<string,number>()
 for(const a of s.realm.armies){
   if(a.wounds?.some(Boolean)&&canRecover(s,a)){
     const roster=companyRoster(a)
     a.wounds=a.wounds.map((damage,i)=>Math.max(0,damage-healAmount(roster[i],a.experience?.[i])))
     messages.push('Company '+a.id+' recovered health at a friendly settlement.')
   }
   if(!a.count||!a.casualties?.length||!canRecover(s,a))continue
   const roll=seededRandom(s.seed^Math.imul(s.turn,7919)^Math.imul(a.id,104729))
   const slots=replacements(s,a.tile)-(filled.get(a.tile)??0)
   for(let i=0;i<slots&&a.casualties?.length;i++){
   const index=Math.floor(roll()*a.casualties.length)
   const cost=healCost(a.casualties[index])
   if(s.stock.materials<cost){messages.push('Company '+a.id+' needs '+cost+' materials for repairs.');continue}
   if(s.stock.supplies<replacementFood){messages.push('Company '+a.id+' needs food for replacements.');break}
   if(!civiliansAt(s,a.tile)){messages.push('No civilians available for replacements.');break}
   changePopulation(s,a.tile,-1)
   filled.set(a.tile,(filled.get(a.tile)??0)+1)
   s.stock.supplies-=replacementFood
   s.stock.materials-=cost
   const [kind]=a.casualties.splice(index,1)
   if(!a.casualties.length)delete a.casualties
   const roster=companyRoster(a),at=roster.lastIndexOf(kind)
   a.wounds?.splice(at<0?roster.length:at+1,0,0)
   a.honors?.splice(at<0?roster.length:at+1,0,null)
   a.experience?.splice(at<0?roster.length:at+1,0,0)
   roster.splice(at<0?roster.length:at+1,0,kind)
   a.roster=roster
   a.count++
   numberRecruits(s,a)
   s.troops++
   messages.push('Company '+a.id+' recovered 1 '+({line:'musketeer',rider:'cavalry rider',battery:'artillery troop',sapper:'sapper'})[kind]+'.')
   }
 }
 return messages
}

export function buildFarm(s:State){
 if(s.battle||!hasTechnology(s,'agriculture')||s.realm.farm>=4||s.realm.gold<40)return s
 const n=structuredClone(s);n.realm.gold-=40;n.realm.farm++;return n
}
export function buildMarket(s:State){
 if(s.battle||!hasTechnology(s,'steam')||s.realm.market||s.realm.gold<80)return s
 const n=structuredClone(s);n.realm.gold-=80;n.realm.market=true;return n
}
export function splitCompany(s:State,id:number){
 const a=s.realm.armies.find(a=>a.id===id)
 if(s.battle||!a||a.count<2||!hasTechnology(s,'militia'))return s
 const units=companyUnits(a)
 if(units.length<2)return s
 // Split at a unit boundary so a single wounded unit cannot become two.
 const cut=units[Math.ceil(units.length/2)].start
 const n=structuredClone(s),v=n.realm.armies.find(a=>a.id===id)!
 v.roster=companyRoster(v)
 const names:NonNullable<Army['squadNames']>={}
 for(const kind of kinds){
   const kept=units.filter(u=>u.start<cut&&u.kind===kind).length
   const moved=v.squadNames?.[kind]?.splice(kept)
   if(moved?.length)names[kind]=moved
 }
 n.realm.armies.push({...v,squadNames:names,honors:v.honors?.splice(cut),wounds:v.wounds?.splice(cut),experience:v.experience?.splice(cut),
   commander:v.commander??(v.id-1)%3,casualties:v.casualties?.splice(Math.ceil(v.casualties.length/2)),
   roster:v.roster.splice(cut),id:n.realm.serial++,count:v.count-cut,leader:false})
 v.count=cut
 return n
}
export function assignCommander(s:State,id:number){
 if(s.battle||!hasTechnology(s,'professional')||!s.realm.armies.some(a=>a.id===id))return s
 const n=structuredClone(s);n.realm.armies.forEach(a=>a.leader=a.id===id);return n
}
