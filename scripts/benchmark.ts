// Deterministic action policies. Run via npm run benchmark > results.log or vite-node directly for JSON.
import {execFileSync} from 'node:child_process'
import {CAPITAL,distance,tileById,storedFood,initialState,endTurn,availableBuildings,startBuilding,setCouncilOrder,councilRoles,world,influence,facility,restart,startJob,built,income} from '../src/game'
import {truce,contested,visibleForce,exploreSite,connected} from '../src/campaign'
import {buildTown} from '../src/towns'
import {moveUnit,armyRoutes} from '../src/movement'
import {beginBattle,resolveBattle} from '../src/battle'
import {attackForecast} from '../src/autoAttack'
import {isAnomaly} from '../src/expeditions'
import {researchChoices,startDiscovery} from '../src/research'
import {assemble} from '../src/assembly'
import {goldRate} from '../src/realm'
import {companyUnits} from '../src/roster'
import {battles} from './skirmishes'

const build=execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim()
const seeds=Array.from({length: Number(process.env.WORLDS || 30)},(_,i)=>Math.imul(0x9e3779b1,i+1)>>>0)
const policies=['idle','auto','builder','trader','military','defender','diplomat','settler']
const styles=process.env.STYLES?.split(',')??policies
if(styles.some(style=>!policies.includes(style)))throw Error('Unknown policy. Choose from '+policies.join(', '))
function simulate(seed:number,style:string){
 let s=initialState(seed)
 const settler=style==='settler'
 const village=Object.keys(s.realm.villages)[0]
 const sites=s.explored.filter(id=>s.campaign.sites[id])
 const anomaly=sites.find(id=>isAnomaly(s.campaign.sites[id]))!,shared=sites.find(id=>id!==anomaly)!
 const actions:string[]=[],turns=[]
 let firstTown=0,firstDamage=0,firstRival=0,firstContest=0,fights=0,secured=0
 if(style==='auto'||style==='defender')for(const role of councilRoles)s=setCouncilOrder(s,role,{mode:'automate'})
 if(style==='defender')Object.assign(s.council.marshal,{priority:'defend',company:1,autoCombat:true})
 if(style==='trader'||style==='diplomat')s=setCouncilOrder(s,'marshal',{mode:'automate'})
 for(let t=1;t<=50;t++){
   if(s.realm.villages[village].level)firstTown ||= t
   if(contested(s).length)firstContest ||= t
   if(s.campaign.fort<100)firstDamage ||= t
   if(s.campaign.forces.some(f=>f.owner&&visibleForce(s,f.tile)))firstRival ||= t
   if([5,10,20,30,50].includes(t)||s.campaign.result){
     const held=Object.entries(s.realm.villages).filter(([,v])=>v.status==='Claimed')
     const rate=income(s)
     turns.push({t,food:s.stock.supplies,mats:s.stock.materials,gold:s.realm.gold,net:{...rate,supplies:storedFood(rate.supplies),gold:goldRate(s)},tech:s.research.completed.length,
       revealed:s.explored.length,fort:s.campaign.fort,roads:held.filter(([id])=>connected(s,id)).length,claimed:held.length,
       buildings:s.city.progress.filter((_,i)=>built(s,i)).length,troops:s.troops,fights,
       veterans:s.realm.armies.flatMap(companyUnits).filter(u=>u.xp>=50).length})
   }
   if(s.campaign.result||t===50)break
   if(settler||['builder','military','trader','diplomat'].includes(style)){
     if(t===1){
       s=exploreSite(moveUnit(s,1,shared),shared,1)
       s=moveUnit(s,0,anomaly)
       if(!settler)for(const tile of world(s))if(influence(s,tile)&&facility(tile)==='Laboratory')s=restart(s,tile.id)
     }
     if(t===2)s=exploreSite(s,anomaly)
     if(settler&&t===2)s=moveUnit(s,1,CAPITAL)
     if(s.city.active===-1){
       const order=settler?[1,5,0,2,4,3,6]:style==='military'?[0,6,5,1,2,3,4]:(style==='trader'||style==='diplomat')?[5,4,1,2,3,0,6]:[1,2,5,4,3,0,6]
       const act=order.find(i=>availableBuildings(s).includes(i))
       if(act!==undefined&&(!settler||!!firstTown||[0,1,5].includes(act)))s=startBuilding(s,act)
     }
     if(!s.research.active){
       const choices=researchChoices(s)
       const id=(style==='military'?['militia','cavalry','artillery']:['roads','townships','commerce','mathematics','steam','agriculture']).find(k=>choices.includes(k))??choices[0]
       if(id)s=startDiscovery(s,id)
     }
     if(style==='diplomat')for(const force of contested(s))s=truce(s,force.owner)
     if(style!=='military'){
       if(t>=2&&s.realm.villages[village].status==='Neutral'){
         const company=s.realm.armies[0]
         if(company){
           const distanceToVillage=(id:string)=>distance(tileById(id,s)!,tileById(village,s)!)
           const step=[...armyRoutes(s,company.id).keys()].sort((a,b)=>distanceToVillage(a)-distanceToVillage(b))[0]
           if(step&&distanceToVillage(step)<distanceToVillage(company.tile))s=moveUnit(s,company.id,step)
           const attack=beginBattle(s,village,company.id)
           const forecast=attackForecast(attack)
           if(forecast?.outcome==='Victory'){
             s=resolveBattle({...attack,battle:forecast.battle},undefined,{},true)
             fights++
           }
         }
       }
       for(const k of ['road','grow'] as const)s=buildTown(s,village,k)
     }
     if(t<=5)for(const tile of world(s))if(tile.resource&&(!settler||tile.resource==='materials')&&influence(s,tile))s=startJob(s,'extractor',tile.id)
     if(settler&&firstTown&&goldRate(s)>=5&&t%3===0)s=assemble(s,{line:2,rider:0,battery:0})
     if(style==='military'?t%5===0:style==='builder'&&[10,15,20].includes(t))s=assemble(s,{line:3,rider:0,battery:0})
     actions.push([t,s.city.active,s.research.active?.id,s.realm.villages[village].status,s.realm.armies.length,s.jobs.map(j=>j.tile)].join('/'))
   }
   const patrol=s.campaign.forces.find(f=>f.patrol)
   s=endTurn(s,'auto')
   if(patrol&&s.campaign.forces.every(f=>f.id!==patrol.id))secured++
   fights+=(s.log[0].match(/held against|breached|Company attacked|pillaged/gi)??[]).length
   if(s.councilReports[0].entries.some(e=>e.includes('Executed')&&e.includes('Intercept ')))fights++
 }
 return {seed,style,firstTown,turns,actions,secured,firstContest,firstDamage,firstRival,lost:s.campaign.result?s.turn:0}
}
const worlds=process.env.ONLY==='combat'?[]:styles.flatMap(style=>seeds.map(seed=>simulate(seed,style)))
const combat=process.env.ONLY==='world'?[]:battles()
console.log(JSON.stringify({build,seeds,worlds,combat}))
