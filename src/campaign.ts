import {automataRoster,upgradeAutomaton,forceUnitMax,type ForceUnit} from './automata'
import {marchRaid,raidFromCamp,type Raid} from './raids'
import {watchtowers} from './development'
import {towerPositions} from './battleMap'
import {warGoal,rivalEngagement,fieldClashes} from './rivalWars'
import {recordMilestones} from './milestones'
import {hasPioneer,pioneer} from './pioneers'
import {initialRival,rivalTurn,legionRoles} from './rivalIndustry'
import {recoverBlueprint,hasTechnology} from './research'
import {consumeGoal,trucePrice} from './economy'
import {remember,isRelic,recordVeterans} from './legacy'
import {collectFind,isAnomaly} from './expeditions'
import {CAPITAL,surveyRadius,world,tileById,distance,influence,rivalLand,facility,discover,visibleTiles,type State,type Tile} from './game'
import {strength,reserve,speed,mergeMovement,type Army} from './realm'
import {squadSize,companyWages,effectiveness,maxHP,companyRoster,companyUnits,kinds,damageCompany,damagePlan,lossLabel,rotation} from './roster'
import {takeCommand} from './assignments'
import {localEconomy,settleCapitals} from './townCity'
import {seededRandom} from './random'
import {beginDefense,resolveBattle,type Role} from './battle'
import {autoAttack,attackForecast,routineWin} from './autoAttack'
import {roads} from './towns'

import {empires,factionAt,factions,estate} from './provinces'
export {factions}
export type Force={raidOwner?:string,regroupUntil?:number,camp?:true,origin?:string,occupation?:number,blockadeTurn?:number,patrol?:string,units?:ForceUnit[],id:number,tile:string,owner:string,count:number,kind:'Scout'|'Legion'|'Raiders'|'Automata'|'Core',goal:string}
export type Camp=Force & {camp:true,kind:'Raiders'|'Automata'}
export const forceLabel=(f:Force)=>f.camp?(f.kind==='Raiders'?'Rogue camp':'Automaton camp'):f.kind
export const campBounty=(f:Force)=>f.kind==='Raiders'?75:100
export function campaign(rivalWars=true,compact=false){
 return {raid:undefined as Raid|undefined,regions:false,milestones:{} as Record<string,number>,cachePoints:0,machinery:0,caravan:0,traded:0,repaired:0,fort:100,serial:1,forces:[] as Force[],camps:{} as Record<string,Camp>,rivals:empires({rivalWars,compact}).map(f=>initialRival(f.home)),
  sites:{} as Record<string,string>,reports:[] as string[],result:'',awakened:false,cores:0}
}
export type Campaign=ReturnType<typeof campaign>
const hex=(s:State,id:string)=>tileById(id,s)!
const dist=(s:State,a:string,b:string)=>distance(hex(s,a),hex(s,b))
export const ownerName=(home:string)=>factionAt(home)?.name??'Wilds'
// Camps stay on their original hex even at zero strength. Only parties in
// forces take movement turns. Camp guards use negative IDs in tactical battles.
export function forceAt(s:State,id:string){
 const camp=s.campaign.camps[id]
 return camp?.count?camp:s.campaign.forces.find(f=>f.tile===id)
}
export function battleForce(s:State){
 const b=s.battle
 if(!b?.force)return
 const guard=s.campaign.camps[b.target]
 return guard?.id===b.force&&guard.count?guard:s.campaign.forces.find(f=>f.id===b.force)
}
export function connected(s:State,id:string){
 const seen=new Set<string>()
 let key=id
 while(key!==CAPITAL&&!s.realm.cities.includes(key)){
   if(seen.has(key))return false
   seen.add(key)
   if(s.realm.villages[key]?.status==='Occupied')return false
   const path=s.realm.villages[key]?.road??s.siteRoads[key]
   if(!path||path.some(p=>forceAt(s,p)))return false
   key=path[path.length-1]
 }
 return true
}
export function friendlyTerritory(s:State,id:string){
 const tile=hex(s,id)
 if(s.realm.villages[id]?.status==='Occupied'||rivalLand(s,tile)&&!influence(s,tile))return false
 if(roads(s).some(path=>connected(s,path[0])&&path.some(p=>dist(s,p,id)<=1)))return true
 if(!influence(s,tile))return false
 if(dist(s,CAPITAL,id)<=surveyRadius(s)||s.realm.cities.some(city=>dist(s,city,id)<=1)||
    Object.entries(s.realm.villages).some(([key,v])=>v.status==='Claimed'&&dist(s,key,id)<=(v.level??0)))return true
 // Flood from cities so an isolated group of posts cannot supply itself.
 const network=new Set([CAPITAL,...s.realm.cities])
 for(const home of network){
   const reach=hasTechnology(s,'frontier-charter')?5:home===CAPITAL?2+surveyRadius(s):3
   for(const post of s.outposts){
     if(network.has(post)||forceAt(s,post)?.occupation||dist(s,home,post)>reach)continue
     if(dist(s,post,id)<=1)return true
     network.add(post)
   }
 }
 return false
}
function territory(s:State,id:string){
 if(friendlyTerritory(s,id))return 'Friendly'
 return s.realm.villages[id]?.status==='Occupied'||rivalLand(s,hex(s,id))?'Enemy':'Neutral'
}
export function fieldConditions(s:State,id:string){
 const zone=territory(s,id)
 const percent=(zone==='Friendly'?0:zone==='Enemy'?50:25)*(hasTechnology(s,'autonomous')?.5:1)
 const effect=percent?'+'+percent+'% wages':'+10% strength'
 return {zone,percent,effect}
}
export function upkeep(s:State,a:Army){
 const conditions=fieldConditions(s,a.tile),base=companyWages(a)
 const surcharge=Math.round(base*conditions.percent/100)
 return {...conditions,base,surcharge,total:base+surcharge}
}
export function upkeepText(s:State,a:Army){
 const {zone,effect,total}=upkeep(s,a)
 return zone+' · '+effect+' · '+total+' gold/turn'
}
export function expenses(s:State){
 const villages=Object.values(s.realm.villages),towns=villages.filter(v=>v.status==='Claimed')
 const size=towns.length+s.realm.cities.length
 const scale=Math.max(0,size-1)
 const payroll=s.realm.armies.map(a=>upkeep(s,a))
 return {wages:payroll.reduce((n,u)=>n+u.base,0),field:payroll.reduce((n,u)=>n+u.surcharge,0),
   administration:hasTechnology(s,'administration')?0:towns.reduce((n,v)=>n+2+2*(v.level??0),0)+Math.ceil(scale/(hasTechnology(s,'civil-service')?2:1)),
   trade:Object.entries(s.realm.villages).filter(([id,v])=>v.trade&&!v.patron&&!blockaded(s,id)).length*4+towns.reduce((n,v)=>n+(v.road&&connected(s,v.road[0])?((v.specialization===3?15:3)+(hasTechnology(s,'commerce')?4:0)):0),0)}
}
export const fieldNames=['Vale · Quartermaster','Soren · Vanguard','Iris · Engineer']
export function commander(a:Army){return a.commander??(a.id-1)%3}
export function veteran(a:Army){
 return (a.experience??[]).reduce((n,x)=>n+Math.min(2,Math.floor(x/50)),0)/Math.max(1,a.count)
}
export function promote(a:Army){
 a.experience=Array.from({length:a.count},(_,i)=>(a.experience?.[i]??0)+5)
}
export function mergedCompany(s:State,from:Army,to:Army):Army{
 const combined:Army={
   ...to,count:to.count+from.count,roster:[...companyRoster(to),...companyRoster(from)],
   heavy:to.heavy||from.heavy,walker:to.walker||from.walker,leader:to.leader||from.leader,
 }
 for(const key of ['experience','wounds'] as const){
   if(to[key]||from[key])combined[key]=[to,from].flatMap(a=>Array.from({length:a.count},(_,i)=>a[key]?.[i]??0))
 }
 if(to.honors||from.honors){
   combined.honors=[to,from].flatMap(a=>Array.from({length:a.count},(_,i)=>a.honors?.[i]??null))
 }
 if(to.squadNames||from.squadNames){
   combined.squadNames={}
   for(const kind of kinds){
     const names=[to,from].flatMap(a=>companyUnits(a).filter(u=>u.kind===kind).map((_,i)=>a.squadNames?.[kind]?.[i]??''))
     if(names.some(Boolean))combined.squadNames[kind]=names
   }
 }
 mergeMovement(s,combined,from,to)
 return combined
}

export function reorganize(s:State,from:number,to:number,kind?:Role){
 if(s.battle||s.campaign.result||from===to)return s
 const n=structuredClone(s),units=n.realm.armies,a=units.find(u=>u.id===from),b=units.find(u=>u.id===to)
 if(!a||!b||a.tile!==b.tile)return s
 takeCommand(n,a);takeCommand(n,b)
 if(!kind){
   units[units.indexOf(b)]=mergedCompany(s,a,b)
   units.splice(units.indexOf(a),1)
   return n
 }
 if(a.spent||b.spent)return s
 const source=companyRoster(a),dest=companyRoster(b)
 const start=source.indexOf(kind)
 if(start<0)return s
 let count=1
 while(count<5&&source[start+count]===kind)count++
 const xp=a.experience??Array(a.count).fill(0),other=b.experience??Array(b.count).fill(0)
 const honors=a.honors?.splice(start,count)
 if(honors&&!b.honors)b.honors=Array(b.count).fill(null)
 const damage=a.wounds?.splice(start,count)
 if(damage&&!b.wounds)b.wounds=Array(b.count).fill(0)
 const batch=source.splice(start,count),scores=xp.splice(start,count)
 for(let i=0;i<count;i++){
   const at=dest.lastIndexOf(batch[i]),j=at<0?dest.length:at+1
   b.honors?.splice(j,0,honors?.[i]??null)
   b.wounds?.splice(j,0,damage?.[i]??0)
   dest.splice(j,0,batch[i]);other.splice(j,0,scores[i])
 }
 b.roster=dest;b.experience=other;b.count+=count;a.count-=count;a.roster=source;a.experience=xp
 if(!a.count){
   b.leader||=a.leader
   units.splice(units.indexOf(a),1)
 }
 return n
}
export const guardCost=55
export function threatened(s:State,id:string){
 const v=s.realm.villages[id]
 return v?.status==='Neutral'&&!v.patron?s.campaign.forces.find(f=>f.patrol===id&&f.blockadeTurn!==undefined):undefined
}
export function blockaded(s:State,id:string){
 return (threatened(s,id)?.blockadeTurn??Infinity)<=s.turn
}
export function hireGuard(s:State,id:string){
 const f=threatened(s,id)
 if(!f||s.battle||s.campaign.result||s.realm.gold<guardCost)return s
 const n=structuredClone(s),v=n.realm.villages[id]
 n.realm.gold-=guardCost
 removeForce(n,f.id)
 v.trade=true
 const report=v.name+' secured by local guards · −'+guardCost+' gold · Trade active (+4 gold/turn).'
 n.campaign.reports=['T'+s.turn+' · '+report,...n.campaign.reports].slice(0,24)
 n.log=[report,...n.log].slice(0,30)
 return n
}
// Only contest sites a company can approach on known land.
function reachable(s:State,target:string){
 const queue=new Set([CAPITAL]),known=new Set(s.explored)
 for(const from of queue){
   if(dist(s,from,target)===1)return true
   for(const t of neighbors(s,from))if(known.has(t.id)&&!s.realm.villages[t.id]&&!forceAt(s,t.id))queue.add(t.id)
 }
 return false
}
export const deals={trade:30,protect:45,annex:80}
export function treaty(s:State,id:string,action:keyof typeof deals){
 const v=s.realm.villages[id]
 if(blockaded(s,id)||!v||v.status!=='Neutral'||v.patron||!s.explored.includes(id)||s.realm.gold<deals[action]||s.battle)return s
 if(action==='trade'?v.trade:action==='protect'?!v.trade||v.protected:!v.protected||(v.trust??0)<3)return s
 const n=structuredClone(s),t=n.realm.villages[id]
 n.realm.gold-=deals[action]
 if(action==='trade')t.trade=true
 if(action==='protect')t.protected=true
 if(action==='annex'){
   t.status='Claimed';t.trade=false;t.protected=false
   recordMilestones(n)
   remember(n,{tile:id,title:t.name+' joined Ironhaven',detail:'The village joined peacefully after three turns of protection.'})
 }
 return n
}
export {trucePrice}
export const ransomPrice=(s:State,id:string)=>160+60*(s.realm.villages[id]?.level??0)
export function liberate(s:State,id:string,detail:string){
 const v=s.realm.villages[id]
 if(v?.status!=='Occupied')return
 remember(s,{tile:id,title:v.name+' liberated',detail,rival:v.patron})
 v.status='Claimed'
 recordMilestones(s)
 delete v.patron
 discover(s)
}
function awardStores(s:State,id:string,capital=false){
 const gold=capital?50:25,materials=capital?120:60
 s.realm.gold+=gold
 s.stock.materials+=materials
 const detail='Captured stores · +'+gold+' gold and +'+materials+' materials'
 s.campaign.reports=['T'+s.turn+' · '+objectiveName(s,id)+' · '+detail,...s.campaign.reports].slice(0,24)
 return detail
}
export function claimStores(s:State,id:string){
 // Captured charts give permanent visibility just like scouting.
 const center=hex(s,id)
 const charts=world(s).filter(t=>distance(t,center)<=3).map(t=>t.id)
 s.explored=[...new Set([...s.explored,...charts])]
 return awardStores(s,id)+' · Local maps recovered'
}
export function conquerCapital(s:State,home:string){
 if(s.realm.cities.includes(home))return ''
 s.realm.cities.push(home)
 settleCapitals(s)
 let stores=awardStores(s,home,true)+recoverBlueprint(s,'capital')
 if(s.compact&&s.realm.cities.length===1){
   for(const r of s.campaign.rivals)if(!s.explored.includes(r.home))s.explored.push(r.home)
   stores+=' · Rival capitals charted. Train reinforcements here under Armies.'
 }
 for(const r of s.campaign.rivals){
   if(r.home===home||r.overlord===home)delete r.overlord
   if(r.home===home||r.allyTarget===home)delete r.allyTarget
   if(r.home===home){r.pact=0;delete r.siege;delete r.training}
 }
 for(const [id,owner] of Object.entries(s.realm.frontier))if(owner===home){
   delete s.realm.frontier[id]
   if(s.resourceSites[id]){
     s.claims.push(id)
     if(!s.explored.includes(id))s.explored.push(id)
   }
 }
 s.campaign.forces=s.campaign.forces.filter(u=>u.owner!==home)
 for(const [id,v] of Object.entries(s.realm.villages))if(v.patron===home){
   if(v.status==='Occupied')liberate(s,id,'The fall of '+ownerName(home)+' ended the occupation.')
   else delete v.patron
 }
 recordMilestones(s)
 return stores
}
export function ransom(s:State,id:string){
 const v=s.realm.villages[id],price=ransomPrice(s,id)
 if(s.campaign.result||s.battle||v?.status!=='Occupied'||!v.patron||s.realm.gold<price)return s
 const n=structuredClone(s)
 n.realm.gold-=price
 const rival=n.campaign.rivals.find(x=>x.home===v.patron)
 if(rival)rival.gold+=price
 liberate(n,id,'Paid '+price+' gold to '+ownerName(v.patron)+' for the withdrawal of its garrison.')
 return n
}
export function truce(s:State,home:string){
 const r=s.campaign.rivals.find(v=>v.home===home)
 const price=trucePrice(s,home)
 if(s.battle||s.campaign.result||!r||r.overlord||r.pact||s.realm.gold<price||s.realm.cities.includes(home))return s
 const n=structuredClone(s)
 n.campaign.forces=n.campaign.forces.filter(f=>!(f.owner===home&&f.occupation))
 if(n.legacy)n.legacy.treaties[home]=(n.legacy.treaties[home]??0)+1
 remember(n,{tile:CAPITAL,title:'Truce with '+ownerName(home),detail:price+' gold for eight turns of peace.',rival:home})
 consumeGoal(n,'truce')
 n.realm.gold-=price
 const rival=n.campaign.rivals.find(v=>v.home===home)!
 rival.pact=8;rival.gold+=price
 return n
}
// Only the chosen Pioneer or company pays for exploration.
export function canExploreSite(s:State,id:string,unit:number){
 const site=s.campaign.sites[id]
 if(!site||s.battle||s.campaign.result||forceAt(s,id)||!s.explored.includes(id))return false
 if(unit<=0){const p=pioneer(s,unit);return p?.tile===id&&p.moves>0}
 if(isAnomaly(site))return false
 const a=s.realm.armies.find(u=>u.id===unit)
 return !!a&&a.count>0&&a.tile===id&&a.spent<speed(s,a)
}
export function exploreSite(s:State,id:string,unit=0){
 if(isRelic(s.campaign.sites[id])||!canExploreSite(s,id,unit))return s
 const n=structuredClone(s),site=n.campaign.sites[id]
 delete n.campaign.sites[id]
 if(unit<=0)pioneer(n,unit)!.moves--
 else n.realm.armies.find(u=>u.id===unit)!.spent++
 const roll=seededRandom(s.seed+hex(s,id).q+hex(s,id).r*50)()
 let report=collectFind(n,id,site)
 if(!report) {
   if(site==='Vault colony'){n.civilians+=60;report='60 settlers joined Ironhaven'}
   else if(roll<.2){if(unit<=0)pioneer(n,unit)!.moves=0;report='Collapsed tunnels ended the expedition'}
   else if(roll<.6){n.stock.materials+=180;report='Recovered 180 materials'}
   else {n.stock.data+=90;n.realm.gold+=60;report='Recovered 90 knowledge and 60 gold'}
 }
 if(isAnomaly(site))report+=recoverBlueprint(n,'anomaly')
 n.log=[site+' · '+report,...n.log].slice(0,30)
 return n
}
export function checkResult(s:State){
 s.campaign.result=s.campaign.fort<=0?'Defeat':''
}
function neighbors(s:State,id:string){
 const {q,r}=hex(s,id)
 return [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]].map(([x,y])=>tileById((q+x)+','+(r+y),s)).filter((t):t is Tile=>!!t&&t.terrain!=='water')
}
// Choose a land path around water and other formations, preferring steps toward the objective.
function step(s:State,f:Force){
 const direct=neighbors(s,f.tile).find(t=>!t.name&&!s.realm.villages[t.id]&&!forceAt(s,t.id)&&dist(s,t.id,f.goal)<dist(s,f.tile,f.goal))
 if(direct)return direct.id
 const queue=new Map([[f.tile,'']])
 for(const [id,first] of queue){
   const options=neighbors(s,id).sort((a,b)=>dist(s,a.id,f.goal)-dist(s,b.id,f.goal))
   for(const t of options){
     if(t.id===f.goal)return first||t.id
     if(queue.has(t.id)||forceAt(s,t.id)||t.name||s.realm.villages[t.id])continue
     if(dist(s,t.id,f.goal)===1)return first||t.id
     queue.set(t.id,first||t.id)
   }
 }
}
function spawn(s:State,tile:string,kind:Force['kind'],count:number,goal:string,owner=''){
 if(forceAt(s,tile))return
 s.campaign.forces.push({id:s.campaign.serial++,tile,owner,count,kind,goal})
}
function losses(s:State,a:Army,count:number){
 const before=structuredClone(a)
 const plan=damageCompany(s,a,count)
 recordVeterans(s,before,a,a.tile)
 return lossLabel(plan)
}
export function forceRoster(f:Force):ForceUnit[]{
 if(f.kind==='Automata')return f.units?f.units.map(upgradeAutomaton):automataRoster(f.count,f.id)
 if(f.units)return f.units
 const roles=f.kind==='Legion'?legionRoles(factions.findIndex(x=>x.name===factionAt(f.owner)?.name),f.count):
   Array.from({length:Math.ceil(f.count/squadSize)},(_,i)=>rotation[i%rotation.length])
 return roles.map((role,i)=>({role,hp:maxHP[role],crew:Math.min(squadSize,f.count-i*squadSize)}))
}
export function survivingForce(f:Force,hit:number,protectLast=true){
 const units=structuredClone(forceRoster(f))
 const {lost,damage}=damagePlan(units,hit,protectLast)
 units.splice(units.length-lost)
 if(damage)units.at(-1)!.hp-=damage
 return units
}
export function removeForce(s:State,id:number){
 const f=s.campaign.forces.find(x=>x.id===id)
 if(f?.kind==='Core')s.campaign.cores++
 s.campaign.forces=s.campaign.forces.filter(x=>x.id!==id)
}
// Persisted tactical survivors contribute in proportion to their wounds.
export function forceStrength(f:Force){
 if(!f.units?.length)return f.count
 const units=forceRoster(f),crew=units.reduce((n,u)=>n+u.crew,0)
 return f.count*units.reduce((n,u)=>n+u.crew*effectiveness(u.hp,forceUnitMax(u)),0)/Math.max(1,crew)
}
// A defeated legion stops its own empire's recruitment, including an order
// already paid for. Other legions and diplomatic withdrawals are unaffected.
export function defeatForce(s:State,f:Force){
 removeForce(s,f.id)
 if(f.kind!=='Legion')return ''
 const rival=s.campaign.rivals.find(r=>r.home===f.owner)
 if(!rival)return ''
 rival.rebuildUntil=s.turn+5
 if(!s.explored.includes(rival.home))s.explored.push(rival.home)
 const detail=ownerName(f.owner)+' exposed through turn '+(rival.rebuildUntil-1)+' · 2 fewer defenders. Training resumes on turn '+rival.rebuildUntil+'.'
 remember(s,{tile:f.tile,title:ownerName(f.owner)+' regrouping',detail,rival:rival.home})
 return detail
}
export function defenseAt(s:State,id:string){
 const defenders=s.realm.armies.filter(u=>u.tile===id)
 const capital=id===CAPITAL,local=s.realm.villages[id]
 const base=capital?8+reserve(s):local?.protected?local.defense:local?.status==='Claimed'?6+6*(local.level??0):s.realm.cities.includes(id)?14:0
 const pass=hex(s,id).terrain==='ridge'
 const fortified=capital||s.realm.cities.includes(id)||!!local?.level
 const towers=watchtowers(capital?s.city:local?.status==='Claimed'?local.city:s.realm.captured[id])
 // Keep a damaged pair on its original pads. Extra plots cover vacant pads
 // in later battles and never displace a mobile unit or a reinforcement.
 const all=towers.flatMap(({hp,source,max})=>hp.map((health,slot)=>({health,source,max,slot})))
 const backup=all.slice(towerPositions.length).filter(t=>t.health)
 const emplacements=towerPositions.flatMap((pos,i)=>{
   const t=all[i]?.health?all[i]:backup.shift()
   return t?[{...t,pos}]:[]
 })
 const towerGuards=emplacements.length
 const towerStrength=emplacements.reduce((n,t)=>n+squadSize*t.health/t.max,0)
 const defense=(base+towerStrength+defenders.reduce((n,u)=>n+strength(s,u),0)*(pass?1.4:1))*(fortified?1.15:1)
 const name=hex(s,id).name??local?.name??id
 return {defenders,capital,local,base,fortified,pass,defense,name,towers,towerGuards,emplacements}
}
export const initiative=1.15
function queueAttack(s:State,f:Force,id:string){
 s.incoming!.push({force:f.id,tile:id})
}
export function breach(s:State,f:Force,id:string,news:string[]){
 const {defenders,capital,local,name}=defenseAt(s,id)
 if(f.origin){
   s.realm.gold=Math.max(0,s.realm.gold-35)
   s.stock.materials=Math.max(0,s.stock.materials-70)
   f.goal=f.origin
   news.push(name+' pillaged. Raiders took up to 35 gold and 70 materials and turned back.')
 }else if(capital){
   s.campaign.fort=Math.max(0,s.campaign.fort-Math.max(12,f.count))
   news.push('Ironhaven breached! Integrity '+s.campaign.fort+'/100.')
   if(f.kind==='Legion'){
     f.regroupUntil=s.turn+3
     news.push('The legion cannot attack again until turn '+f.regroupUntil+'.')
   }
 }else if(local?.status==='Claimed'&&f.owner&&f.kind==='Legion'&&!defenders.some(a=>a.count)){
   local.status='Occupied';local.patron=f.owner
   local.trade=false;local.protected=false
   const detail=ownerName(f.owner)+' seized '+local.name+'. Defeat the garrison or pay for its withdrawal.'
   news.push(detail)
   remember(s,{tile:id,title:local.name+' fell',detail,rival:f.owner})
   removeForce(s,f.id)
 }else if(local||s.realm.cities.includes(id)){
   s.realm.gold=Math.max(0,s.realm.gold-35)
   s.stock.materials=Math.max(0,s.stock.materials-70)
   if(local){local.trade=false;local.protected=false;local.trust=0}
   f.goal=CAPITAL
   news.push(name+' pillaged. Lost up to 35 gold and 70 materials.')
 }else news.push('Company attacked at '+id+'.')
}
// Simultaneous attacks use the survivors of the previous fight. Skip a destroyed
// target or an attacker removed elsewhere during the same frontier phase.
function pruneAttacks(s:State){
 if(!s.incoming)return
 s.incoming=s.incoming.filter(({force,tile})=>s.campaign.forces.some(f=>f.id===force)&&defenseAt(s,tile).defense>0)
 if(!s.incoming.length||s.campaign.result)delete s.incoming
}
export function incomingAttack(s:State){
 const next=s.incoming?.[0]
 const force=next&&s.campaign.forces.find(f=>f.id===next.force)
 if(next&&force)return {...defenseAt(s,next.tile),tile:next.tile,force}
}
export function finishDefense(s:State,news:string[]){
 s.incoming?.shift()
 checkResult(s)
 pruneAttacks(s)
 s.campaign.reports=[...news.map(e=>'T'+s.turn+' · '+e),...s.campaign.reports].slice(0,24)
 s.log=[news.join(' '),...s.log].slice(0,30)
}
// Preserve the existing garrison order separately from field skirmishes.
export function safeDefenses(s:State){
 while((s.autoGarrison||s.autoSkirmishes)&&!s.battle&&s.incoming?.length){
   const a=incomingAttack(s)
   if(!a)break
   const garrison=s.autoGarrison&&!a.defenders.length&&a.base&&
     (a.capital||a.local?.status==='Claimed'||s.realm.cities.includes(a.tile))
   if(!garrison&&!s.autoSkirmishes)break
   const prepared=beginDefense(s),forecast=attackForecast(prepared)
   if(forecast?.outcome!=='Victory'||forecast.lost!==0||(!garrison&&!routineWin(prepared,forecast)))break
   s=resolveBattle({...prepared,battle:forecast.battle},undefined,{},true)
 }
 return s
}
export function autoDefend(s:State){
 if(s.battle||!s.incoming?.length)return s
 const report=autoAttack(beginDefense(s))
 return report.battle?.autoResolved?resolveBattle(report,undefined,{},true):s
}
// Local patrols contest a vein. They never pursue the capital or force combat.
function localFrontier(s:State,news:string[]){
 if(!s.frontierMap||s.turn>6)return
 const rng=seededRandom(s.seed^0x92ac47)
 const arrival=2+Math.floor(rng()*3)
 const scoutTurn=3+Math.floor(rng()*4)
 const home=hex(s,CAPITAL)
 const open=(t:Tile)=>!s.claims.includes(t.id)&&!forceAt(s,t.id)&&!s.realm.armies.some(a=>a.tile===t.id)&&!hasPioneer(s,t.id)&&
   !s.realm.villages[t.id]&&!s.outposts.includes(t.id)&&!s.jobs.some(j=>j.tile===t.id)&&!s.campaign.sites[t.id]
 if(s.turn===arrival){
   const village=Object.keys(s.realm.villages)[0]
   if(!village)return
   const vein=world(s).filter(t=>distance(t,home)===3&&t.resource==='materials'&&t.terrain==='waste'&&open(t)&&!s.extractors.includes(t.id))
     .sort((a,b)=>dist(s,a.id,village)-dist(s,b.id,village))[0]
   if(!vein||!reachable(s,vein.id))return
   const v=s.realm.villages[village]
   s.campaign.forces.push({id:s.campaign.serial++,tile:vein.id,goal:vein.id,owner:'',kind:'Automata',count:10,patrol:village,blockadeTurn:s.turn+3})
   news.push(threatened(s,village)?v.name+' trade threatened. Three turns to clear the Automata or hire guards.':'Automata guard the materials at '+vein.id+'. Defeat them for salvage.')
 }
 if(s.turn===scoutTurn&&rng()<.5){
   const rival=s.campaign.rivals[Math.floor(rng()*s.campaign.rivals.length)]
   if(!rival||rival.overlord||rival.pact||s.realm.cities.includes(rival.home))return
   const tile=world(s).find(t=>distance(t,home)===4&&t.terrain==='waste'&&open(t)&&neighbors(s,t.id).some(x=>distance(x,home)===3))
   if(tile){
     spawn(s,tile.id,'Scout',1,CAPITAL,rival.home)
     news.push(ownerName(rival.home)+' scouts approaching Ironhaven.')
   }
 }
}

export function patrolReward(s:State,f:Force){
 if(!f.patrol)return ''
 const v=s.realm.villages[f.patrol]
 s.stock.materials+=90
 s.realm.gold+=25
 let report=' · +90 materials and +25 gold'
 if(v?.status==='Neutral'&&!v.patron&&(!v.trade||blockaded(s,f.patrol))){
   v.trade=true
   report+=' · '+v.name+' opened trade (+4 gold/turn)'
 }
 return report
}

function operate(s:State,f:Force,news:string[]){
 if(f.origin)return marchRaid(s,f,news)
 if(f.regroupUntil){
   if(s.turn<f.regroupUntil)return
   delete f.regroupUntil
 }
 if(f.patrol){
   if(s.realm.armies.some(a=>dist(s,a.tile,f.tile)<=1))return
   const options=neighbors(s,f.goal).filter(t=>dist(s,t.id,CAPITAL)===3&&reachable(s,t.id)&&!s.realm.villages[t.id]&&
     !s.campaign.sites[t.id]&&!forceAt(s,t.id)&&!hasPioneer(s,t.id)&&!s.outposts.includes(t.id)&&
     !s.realm.armies.some(a=>a.tile===t.id)&&!s.jobs.some(j=>j.tile===t.id))
   if(f.tile===f.goal){
     if(options.length)f.tile=options[s.turn%options.length].id
   }
   else if(!forceAt(s,f.goal)&&!hasPioneer(s,f.goal)&&!s.realm.armies.some(a=>a.tile===f.goal))f.tile=f.goal
   return
 }
 const rival=s.campaign.rivals.find(r=>r.home===f.owner)
 if(rival?.pact&&(!rival.allyTarget||f.kind!=='Legion')){
   const core=s.campaign.forces.find(u=>u.kind==='Core'&&dist(s,u.tile,f.tile)<=1)
   if(core&&f.kind==='Legion'){
     core.units=survivingForce(core,10,false)
     core.count=core.units.reduce((n,u)=>n+u.crew,0)
     if(!core.count)removeForce(s,core.id)
   }
   else if(f.kind==='Legion'&&s.campaign.awakened){
     const goal=s.campaign.forces.find(u=>u.kind==='Core')
     if(goal){
       const next=step(s,{...f,goal:goal.tile})
       if(next&&!forceAt(s,next)&&!s.realm.armies.some(a=>a.tile===next))f.tile=next
     }
   }
   return
 }
 const nearby=s.realm.armies.find(u=>dist(s,u.tile,f.tile)<=1)
 if(nearby&&f.kind!=='Scout'&&!rival?.pact){queueAttack(s,f,nearby.tile);return}
 if(f.kind==='Scout'&&dist(s,f.tile,CAPITAL)<=3&&rival){
   rival.located=true;removeForce(s,f.id)
   news.push(ownerName(f.owner)+' scouts located Ironhaven.');return
 }
 if(s.rivalWars&&rival&&f.kind==='Legion'&&!rival.allyTarget&&f.goal===rival.home){
   f.goal=warGoal(s,rival,f.tile,CAPITAL)
   if(f.goal===rival.home&&dist(s,f.tile,rival.home)<=1)return
 }
 if(s.rivalWars&&rival&&f.kind==='Legion'&&!f.occupation&&rivalEngagement(s,f,rival,news))return
 if(dist(s,f.tile,f.goal)<=1){
   const v=s.realm.villages[f.goal]
   if(v?.status==='Occupied'){f.goal=s.rivalWars&&rival?warGoal(s,rival,f.tile,CAPITAL):CAPITAL;return}
   if(v?.status==='Neutral'&&!v.protected&&f.owner){
     if(!v.patron){
       v.patron=f.owner;v.trade=false;v.defense+=5
       if(s.explored.includes(f.goal)){
         const asset=estate(v),title=ownerName(f.owner)+' took '+v.name
         const detail=title+(asset?' and its '+asset.name:'')+'.'
         news.push(detail)
         remember(s,{tile:f.goal,title,detail,rival:f.owner})
       }
     }
     f.goal=CAPITAL
     return
   }
   if(f.goal!==CAPITAL&&!v&&!s.realm.cities.includes(f.goal)){
     const asset=s.claims.includes(f.goal)||s.outposts.includes(f.goal)||s.city.online.includes(f.goal)||s.extractors.includes(f.goal)||roads(s).some(p=>p.includes(f.goal))
     if(asset&&(!forceAt(s,f.goal)||f.tile===f.goal)){
       if(!f.occupation){
         f.tile=f.goal;f.occupation=3
         news.push(ownerName(f.owner)+' occupied '+objectiveName(s,f.goal)+' for 3 turns. Defeat the legion to reopen it.')
         return
       }
       if(--f.occupation>0)return
       news.push(objectiveName(s,f.goal)+' reopened.')
     }
     f.goal=s.rivalWars&&rival?warGoal(s,rival,f.tile,CAPITAL):CAPITAL;return
   }
   queueAttack(s,f,f.goal);return
 }
 for(let i=0;i<(f.kind==='Scout'||f.kind==='Legion'?2:1);i++){
   const next=step(s,f)
   if(!next||next===f.goal||s.realm.armies.some(a=>a.tile===next))break
   f.tile=next
   if(dist(s,next,f.goal)<=1||s.realm.armies.some(a=>dist(s,a.tile,next)<=1))break
 }
}
// Rival plans reveal contested destinations, never an unseen legion location.
export function objective(s:State,home:string,located:boolean,villages:string[]){
 const nearest=(ids:string[])=>ids.slice().sort((a,b)=>dist(s,a,home)-dist(s,b,home))[0]
 const factions=empires(s)
 const interests=villages.filter(id=>{
   const v=s.realm.villages[id]
   return v.trade||v.protected||v.status==='Claimed'
 })
 if(home===factions[0].home&&s.outposts.length)return nearest(s.outposts)
 if(home===factions[1].home){
   const route=roads(s).flat().filter(id=>id!==CAPITAL&&!s.realm.villages[id]&&!s.realm.cities.includes(id))
   if(route.length)return nearest(route)
   if(interests.length)return nearest(interests)
 }
 if(home===factions[2].home){
   const site=nearest(s.city.online)??nearest([...s.extractors,...s.claims])
   if(site)return site
   if(interests.length)return nearest(interests)
 }
 // Divert a legion for a valuable installation within six hexes of its
 // usual march. One matching client is enough to resume a capital siege.
 if(villages.length){
   const prize=factions.find(f=>f.home===home)?.prize
   const close=nearest(villages)
   const target=nearest(villages.filter(id=>s.realm.villages[id].installation===prize))
   const client=Object.values(s.realm.villages).some(v=>v.patron===home&&v.installation===prize)
   if(target&&!client&&dist(s,home,target)<=dist(s,home,close)+6)return target
   if(!located||home===factions[1].home)return close
 }
 return CAPITAL
}
export function contested(s:State){
 return s.campaign.forces.filter(f=>f.kind==='Legion'&&f.owner&&f.goal!==f.owner&&s.explored.includes(f.goal)&&
   !s.campaign.rivals.find(r=>r.home===f.owner)?.pact&&
   (f.goal!==CAPITAL||visibleForce(s,f.tile)||dist(s,f.tile,CAPITAL)<=6))
}
export const withdrawalPrice=(f:Force)=>35+5*Math.ceil(f.count/squadSize)
export function negotiateWithdrawal(s:State,id:number){
 const f=contested(s).find(u=>u.id===id)
 if(!f||s.battle||s.campaign.result||s.realm.gold<withdrawalPrice(f))return s
 const n=structuredClone(s),r=n.campaign.rivals.find(x=>x.home===f.owner)
 if(!r)return s
 const price=withdrawalPrice(f)
 n.realm.gold-=price;r.gold+=price
 removeForce(n,id)
 remember(n,{tile:f.goal,title:ownerName(f.owner)+' withdrew a legion',detail:price+' gold paid. Other armies remain active.',rival:f.owner})
 return n
}
export function objectiveName(s:State,id:string){
 return s.realm.villages[id]?.name??hex(s,id).name??(s.outposts.includes(id)?'Checkpoint':facility(hex(s,id))??(s.extractors.includes(id)?'Extractor':'Road'))+' '+id
}
function frontier(s:State,news:string[]){
 const c=s.campaign
 for(const [i,r] of c.rivals.entries()){
   const f=empires(s)[i]
   if(r.overlord||s.realm.cities.includes(r.home))continue
   const trained=rivalTurn(s,i,f,news)
   if(r.pact&&!r.allyTarget)continue
   const start=neighbors(s,r.home).find(t=>!forceAt(s,t.id)&&!s.realm.armies.some(a=>a.tile===t.id)&&!s.realm.villages[t.id])
   if(!start)continue
   if(!r.pact&&s.turn===3+i)spawn(s,start.id,'Scout',1,CAPITAL,r.home)
   if(!trained||forceAt(s,start.id))continue
   const villages=Object.keys(s.realm.villages).filter(k=>{
     const v=s.realm.villages[k]
     return !v.patron&&(v.status==='Claimed'||v.protected||v.status==='Neutral')
   }).sort((a,b)=>dist(s,r.home,a)-dist(s,r.home,b))
   const preferred=objective(s,r.home,r.located,villages)
   const goal=s.rivalWars?warGoal(s,r,r.home,preferred):c.forces.some(u=>u.owner===r.home&&u.goal===preferred&&u.kind==='Legion')&&r.located?CAPITAL:preferred
   if(!r.pact&&goal!==CAPITAL&&s.explored.includes(goal))news.push(f.name+' is contesting '+objectiveName(s,goal)+'. Reinforce or negotiate a truce.')
   const units=trained.map(role=>({role,hp:maxHP[role],crew:squadSize}))
   c.forces.push({id:c.serial++,tile:start.id,kind:'Legion',count:units.length*squadSize,goal,owner:r.home,units})
   delete r.training
 }
 for(const f of [...c.forces])if(c.forces.includes(f))operate(s,f,news)
 if(s.rivalWars)fieldClashes(s,news)
 for(const r of c.rivals){
   if(r.pact&&--r.pact===0)delete r.allyTarget
   if(r.siege&&!c.forces.some(f=>f.goal===r.home&&dist(s,f.tile,r.home)<=1))r.siege=Math.max(0,r.siege-2)
 }
 for(const [id,v] of Object.entries(s.realm.villages)){
   if(threatened(s,id)?.blockadeTurn===s.turn)news.push(v.name+' blockaded. Trade and trust paused until the patrol is cleared.')
   if(v.protected&&!blockaded(s,id))v.trust=(v.trust??0)+1
 }
}
export function campaignTurn(s:State,news:string[],unpaid=false){
 const events:string[]=[],c=s.campaign
 const links=roads(s).map(path=>path[0])
 const before=new Set(links.filter(id=>connected(s,id)))
 if(unpaid)for(const a of [...s.realm.armies]){
   events.push('Company '+a.id+' · Unpaid wages · '+losses(s,a,Math.ceil(a.count*.08)))
 }
 // Frontier signals vary with the world seed and pause while sites await exploration.
 const signal=seededRandom(s.seed^Math.imul(s.turn,0x9e3779b1))
 if(Object.values(c.sites).filter(site=>site==='Vault colony'||site==='Lost metropolis').length<5&&signal()<1/6){
   const candidates=world(s).filter(t=>t.terrain!=='water'&&!t.name&&!s.resourceSites[t.id]&&!s.realm.villages[t.id]&&!c.camps[t.id]&&!forceAt(s,t.id)&&!c.sites[t.id]&&!s.legacy?.sites[t.id]&&!s.realm.armies.some(a=>a.tile===t.id)&&dist(s,t.id,CAPITAL)>=5&&dist(s,t.id,CAPITAL)<=11)
   const rng=seededRandom(s.seed+s.turn)
   const t=candidates[Math.floor(rng()*candidates.length)]
   if(t){
     const site=signal()<.5?'Vault colony':'Lost metropolis'
     c.sites[t.id]=site
     if(!s.explored.includes(t.id))s.explored.push(t.id)
     events.push('Anomaly · '+site+' at '+t.id+'. Send the Pioneer.')
   }
 }
 if(s.turn%10===0){
   const factory=s.city.online.find(id=>influence(s,hex(s,id))&&!forceAt(s,id)?.occupation&&facility(hex(s,id))==='Foundry')
   if(factory){s.stock.materials+=90;events.push('Autonomous foundry cycle · +90 materials.')}
 }
 const unattended=!s.incoming
 s.incoming??=[]
 frontier(s,events)
 localFrontier(s,events)
 raidFromCamp(s,events)
 for(const id of links)if(before.has(id)!==connected(s,id)){
   const village=s.realm.villages[id]
   events.push(village?village.name+' · '+roadImpact(s,id):'Site '+id+' · Road bonus '+(connected(s,id)?'restored':'suspended'))
 }
 for(const f of contested(s))if(f.goal===CAPITAL&&dist(s,f.tile,CAPITAL)<=6&&dist(s,f.tile,CAPITAL)>3)
   events.push(ownerName(f.owner)+' approaching Ironhaven. Reinforce or seek a truce.')
 const seen=visibleTiles(s)
 for(const f of c.forces){
   if(f.kind==='Core'&&!s.explored.includes(f.tile))s.explored.push(f.tile)
   if(!f.patrol&&f.goal!==f.origin&&f.goal!==f.owner&&!f.regroupUntil&&seen.has(f.tile)&&dist(s,f.tile,f.goal)<=2)events.push(f.kind+' at '+f.tile+' approaching '+(s.explored.includes(f.goal)?objectiveName(s,f.goal):'an unknown destination')+'.')
 }
 checkResult(s)
 pruneAttacks(s)
 c.reports=[...events.map(e=>'T'+s.turn+' · '+e),...c.reports].slice(0,24)
 news.unshift(...events)
 // Headless turns use the very same attack queue and battlefield as the UI.
 while(unattended&&s.incoming?.length){
   const next=autoDefend(s)
   if(next===s)break
   Object.assign(s,next)
   if(!next.incoming)delete s.incoming
   news.push(next.log[0])
 }
}
export function visibleForce(s:State,id:string){
 const f=forceAt(s,id)
 return f&&(f.kind==='Core'||visibleTiles(s).has(id))?f:undefined
}
export function roadBonus(s:State,id:string){
 return roads(s).some(p=>p.includes(id)&&connected(s,p[0]))?1:0
}

export function breakPact(s:State,home?:string){
 const r=s.campaign.rivals.find(x=>x.home===home)
 if(r){r.pact=0;delete r.allyTarget}
}
export function repair(s:State){
 if(s.campaign.fort>=100||s.campaign.fort<=0||s.stock.materials<160||s.campaign.repaired===s.turn)return s
 const n=structuredClone(s)
 n.stock.materials-=160
 n.campaign.repaired=n.turn
 n.campaign.fort=Math.min(100,n.campaign.fort+20)
 return n
}
export const specialties=['Breadbasket','Manufacturing','Research','Trading depot','Garrison'] as const
export const specialtyBenefits=['+20 food','+16 materials','+12 knowledge, +15 with a working road','+12 gold from trade while the road is connected','+1 HP healed per wounded unit here']
export function roadImpact(s:State,id:string){
 const v=s.realm.villages[id]
 if(!v?.road)return ''
 const linked=localEconomy(v),base=localEconomy({...v,road:undefined})
 return (connected(s,id)?'Road provides ':'Road blocked · Missing ')+((v.specialization===3?15:3)+(hasTechnology(s,'commerce')?4:0))+' gold, '+(linked.food-base.food)+' food, '+(linked.materials-base.materials)+' materials'+(v.specialization===2?', 3 knowledge':'')+' and friendly road support.'
}
export function siteRequirement(s:State,id:string,k:number){
 const resource=s.realm.villages[id]?.installation
 if(k===1&&resource==='arsenal'||k===2&&resource==='relay')return ''
 const adjacent=neighbors(s,id).filter(t=>s.explored.includes(t.id))
 if(k===0&&!adjacent.some(t=>t.resource==='supplies'))return 'Survey adjacent fertile land'
 if(k===1&&!adjacent.some(t=>t.resource==='materials'||facility(t)==='Foundry'))return 'Survey an adjacent deposit or foundry'
 if(k===2&&!adjacent.some(t=>facility(t)==='Laboratory'||t.resource==='data'))return 'Survey adjacent knowledge or a lab'
 if(k===3&&!connected(s,id))return 'Needs a connected road'
 return ''
}
export function specialReason(s:State,id:string,k:number){
 const v=s.realm.villages[id]
 if(!v?.level||v.status!=='Claimed'||v.specialization!==undefined||!specialties[k])return 'Requires an uncommitted township'
 const site=siteRequirement(s,id,k)
 if(site)return site
 return s.stock.materials<120?'Needs 120 materials':''
}
export function specialize(s:State,id:string,k:number){
 if(specialReason(s,id,k))return s
 const n=structuredClone(s)
 n.realm.villages[id].specialization=k
 remember(n,{tile:id,title:n.realm.villages[id].name+' · '+specialties[k],detail:specialtyBenefits[k]+' per turn.'})
 n.stock.materials-=120
 return n
}
