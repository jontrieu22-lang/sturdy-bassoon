import {afterEach,expect,it,vi} from 'vitest'
import {CAPITAL,deserialize,endTurn,newWorld,serialize} from '../src/game'
import {firstOrder,onFrontier,openingRecruit,rememberGuide,resumeGuide,trainOpeningRecruit,villageApproach} from '../src/firstOrders'
import {claimSite} from '../src/resourceSites'
import {develop,settlement} from '../src/construction'
import {moveUnit} from '../src/movement'
import {cancelBatch} from '../src/mobilization'
import {companyUnits} from '../src/roster'
import {startDiscovery} from '../src/research'
import {beginBattle,resolveBattle} from '../src/battle'
import {resolveAttack} from '../src/autoAttack'
import {openingPlans,preferredPlan} from '../src/formationAdvice'
import {achievement,nextMove} from '../src/dispatch'
import {serviceRecord} from '../src/experience'

function mine(seed=42){
 const s=newWorld('quick',seed)
 const order=firstOrder(s)
 if(order.step!=='pioneer')throw Error('Missing mine')
 return claimSite(moveUnit(s,0,order.mine),order.mine)
}

function march(seed:number,train=true){
 const s=mine(seed)
 const workshop=develop(train?trainOpeningRecruit(s):s,CAPITAL,1,'build',settlement(s,CAPITAL).plots[2])
 const next=endTurn(startDiscovery(workshop,'agriculture'))
 const approach=villageApproach(next)!
 const moved=moveUnit(next,approach.company,approach.tile)
 const prepared=beginBattle(moved,approach.village,approach.company)
 return {next,moved,approach,prepared}
}

it('charges the normal price, joins the starter army on turn two and can be refunded',()=>{
 const s=mine(),offer=openingRecruit(s)!
 const queued=trainOpeningRecruit(s)
 expect(queued.realm.gold).toBe(s.realm.gold-offer.cost)
 expect(queued.stock.materials).toBe(s.stock.materials-offer.materials)
 expect(queued.stock.supplies).toBe(s.stock.supplies-offer.supplies)
 expect(trainOpeningRecruit(queued)).toBe(queued)
 const cancelled=cancelBatch(queued,queued.mobilization.queue[0].id)
 expect(cancelled.realm.gold).toBe(s.realm.gold)
 expect(cancelled.stock).toEqual(s.stock)
 const next=endTurn(deserialize(serialize(queued)))
 expect(next.realm.armies).toHaveLength(1)
 expect(companyUnits(next.realm.armies[0])).toHaveLength(4)
 expect(companyUnits(endTurn(s).realm.armies[0])).toHaveLength(3)
 expect(openingRecruit(next)).toBeUndefined()
 expect(openingRecruit({...s,stock:{...s.stock,materials:0}})).toBeUndefined()
 expect(openingRecruit(moveUnit(s,1,villageApproach(s)!.tile))).toBeUndefined()
})

it('allows a charted cache as the only staging tile without collecting it',()=>{
 const {next,moved,approach,prepared}=march(52)
 expect(next.campaign.sites[approach.tile]).toBe('Abandoned convoy')
 expect(moved.campaign.sites).toEqual(next.campaign.sites)
 expect(prepared.battle?.deploying).toBe(true)
})

it('recommends a winning formation on the same battlefield and honors the actual selection',()=>{
 const {prepared}=march(42,false)
 const before=serialize(prepared)
 const plans=openingPlans(prepared),best=preferredPlan(plans)
 expect(serialize(prepared)).toBe(before)
 expect(plans.map(p=>p.name)).toEqual(['Current','Line','Wedge','Spread'])
 expect(plans[0].forecast.outcome).toBe('Defeat')
 expect(best.forecast.outcome).toBe('Victory')
 expect(best.forecast.lost).toBe(Math.min(...plans.filter(p=>p.forecast.outcome==='Victory').map(p=>p.forecast.lost)))
 for(const p of plans){
   expect(p.state.battle!.walls).toEqual(prepared.battle!.walls)
   expect(p.state.battle!.deploying).toBe(true)
   expect(resolveAttack(p.state).battle).toEqual(p.forecast.battle)
 }
})

it('keeps XP and outstanding promotions through a save when reviewing after the next battle',()=>{
 const {prepared,approach}=march(42)
 const plan=preferredPlan(openingPlans(prepared))
 const report=resolveAttack(plan.state,plan.forecast)
 expect(plan.forecast.outcome).toBe('Victory')
 const paid=resolveBattle(report,undefined,{},true)
 expect(paid.battle).toBeUndefined()
 expect(achievement(report,paid)).toMatchObject({emblem:'village',tile:approach.village})
 expect(achievement(paid,paid)).toBeUndefined()
 const saved=deserialize(serialize(paid))
 const units=companyUnits(saved.realm.armies[0])
 expect(units.some(u=>u.xp>=25)).toBe(true)
 const neighbor=newWorld('quick',42)
 // Replay the known legal approach with the returning company's saved roster.
 neighbor.realm.armies=structuredClone(saved.realm.armies)
 neighbor.realm.armies[0].tile=approach.tile
 neighbor.realm.armies[0].spent=0
 neighbor.explored=saved.explored
 const again=beginBattle(neighbor,approach.village,approach.company).battle!
 const veterans=again.squads.filter(u=>!u.enemy&&u.xp?.some(x=>x>=25))
 expect(veterans.length).toBeGreaterThan(0)
 for(const u of veterans)expect(serviceRecord(again,u,false).perkDue).toContain(25)
})

it('links breakthroughs to their use and recommends rebuilding after a defeat',()=>{
 const s=mine()
 const funded={...s,research:{...s.research,bank:100}}
 const next=startDiscovery(funded,'agriculture')
 expect(achievement(funded,next)).toMatchObject({emblem:'discovery',action:'research'})
 expect(achievement(next,next)).toBeUndefined()
 const withCavalry={...s,research:{...s.research,completed:['cavalry']}}
 expect(achievement(s,withCavalry)).toMatchObject({emblem:'discovery',action:'army'})
 expect(nextMove({...s,realm:{...s.realm,armies:[]}},false).action).toBe('army')
})

afterEach(()=>vi.unstubAllGlobals())
it('resumes the follow-up tips without replaying the first march or affecting practice worlds',()=>{
 const storage=new Map<string,string>()
 vi.stubGlobal('localStorage',{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,v:string)=>storage.set(key,v)})
 const s=mine()
 rememberGuide(s,true,true,true)
 expect(resumeGuide(s,false,true)).toBe(true)
 expect(onFrontier(s,false)).toBe(true)
 expect(onFrontier(s,true)).toBe(false)
 rememberGuide(s,false)
 expect(resumeGuide(s,false,true)).toBe(false)
})
