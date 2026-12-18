// Run with node_modules/.bin/vite-node scripts/pacing.ts. Compare two build orders
// on the same worlds, sending reinforcements toward the first surviving company.
import {initialState,CAPITAL,endTurn,tileById,distance,startJob,influence,world} from '../src/game'
import {beginBattle,result,resolveBattle} from '../src/battle'
import {autoAttack} from '../src/autoAttack'
import {moveUnit,armyRoutes} from '../src/movement'
import {reorganize,exploreSite,incomingAttack,autoDefend} from '../src/campaign'
import {isAnomaly} from '../src/expeditions'
import {develop} from '../src/construction'
import {watchtower} from '../src/development'
import {researchChoices,startDiscovery} from '../src/research'
import {assemble} from '../src/assembly'

// --research repeats the same openings with first-card and science-first policies.
const researchRun=process.argv.includes('--research')
function opening(seed:number,tower:boolean){
 const discoveries:{turn:number,id:string}[]=[]
 let s=initialState(seed)
 if(process.argv.includes('--auto'))s.autoGarrison=true
 const d=(a:string,b:string)=>distance(tileById(a,s)!,tileById(b,s)!)
 const queue=[1,tower&&!researchRun?watchtower:5,0,5,1,2,6]
 let i=0,defenses=0,rivals=0,camps=0,attacks=0,repeat=0,homeLoss=0,safe=0
 const seen=new Set<number>()
 for(let t=1;t<=30&&!s.campaign.result;t++){
   if(t===1){
     const sites=s.explored.filter(id=>s.campaign.sites[id])
     const anomaly=sites.find(id=>isAnomaly(s.campaign.sites[id]))!,shared=sites.find(id=>id!==anomaly)!
     s=exploreSite(moveUnit(s,1,shared),shared,1)
     s=moveUnit(s,0,anomaly)
     for(const tile of world(s))if(tile.resource==='materials'&&influence(s,tile))s=startJob(s,'extractor',tile.id)
   }else if(t===2)s=exploreSite(s,s.scout.tile)
   if(s.city.active===-1&&i<queue.length){
     const n=develop(s,CAPITAL,queue[i],'build',i)
     if(n!==s){s=n;i++}
   }
   if(!s.research.active){
     const hand=researchChoices(s)
     const choice=(researchRun&&tower&&['mathematics','computing'].find(id=>hand.includes(id)))||hand[0]
     if(choice)s=startDiscovery(s,choice)
   }
   if(t%5===0&&t<26)s=assemble(s,{line:2,rider:0,battery:0})
   if(t>=2)for(const a of s.realm.armies.slice()){
     if(!s.realm.armies.some(x=>x.id===a.id))continue
     const lead=s.realm.armies[0]
     const target=a.id!==lead.id?lead.tile:Object.keys(s.realm.villages)
       .filter(k=>s.explored.includes(k)&&['Neutral','Occupied'].includes(s.realm.villages[k].status))
       .sort((x,y)=>d(a.tile,x)-d(a.tile,y))[0]??s.campaign.rivals[0].home
     const step=[...armyRoutes(s,a.id).keys()].sort((x,y)=>d(x,target)-d(y,target))[0]
     if(step&&d(step,target)<d(a.tile,target))s=moveUnit(s,a.id,step)
     if(a.id!==lead.id){s=reorganize(s,a.id,lead.id);continue}
     const b=beginBattle(s,target,a.id)
     if(!b.battle)continue
     const n=autoAttack(b)
     if(result(n.battle!)!=='Victory')continue
     s=resolveBattle(n,undefined,{},true)
     attacks++
   }
   const count=s.research.completed.length
   s=endTurn(s)
   if(s.research.completed.length>count)discoveries.push({turn:t,id:s.research.completed.at(-1)!})
   while(s.incoming?.length){
     const b=incomingAttack(s)!
     if(seen.has(b.force.id))repeat++
     seen.add(b.force.id)
     if(b.force.origin)camps++
     if(b.force.owner)rivals++
     defenses++
     const before=s.campaign.fort
     const next=autoDefend(s)
     if(next===s)throw Error('Unresolved defense')
     if(next.campaign.fort<before)homeLoss++
     if(next.log[0].includes('Victory · 0 units lost')&&!b.defenders.length)safe++
     s=next
   }
 }
 const held=Object.values(s.realm.villages).filter(v=>v.status==='Claimed').length
 if(researchRun){
   const major=discoveries.filter(d=>['mass-production','walkers','logistics','combined-arms','siegecraft','bridges','automation','autonomous'].includes(d.id))
   return {turn10:discoveries.filter(d=>d.turn<=10).length,turn30:discoveries.length,
     majorBy30:Number(!!major.length),midgame:major.filter(d=>d.turn>10).length}
 }
 return {attacks,defenses,safe,repeat,rivals,camps,homeLoss,fort:s.campaign.fort,held,defeats:Number(!!s.campaign.result)}
}
for(const tower of [false,true]){
 const runs=Array.from({length:20},(_,i)=>opening(i+1,tower))
 const keys=Object.keys(runs[0]) as (keyof typeof runs[number])[]
 console.log(researchRun?(tower?'Science first':'First card'):tower?'Watchtower':'Trading Post',Object.fromEntries(keys.map(k=>[k,runs.reduce((n,r)=>n+r[k],0)/runs.length])))
}
