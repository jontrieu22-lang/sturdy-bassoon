import {it,expect} from 'vitest'
import {armyDuty,setArmyDuty} from '../src/assignments'
import {beginBattle} from '../src/battle'
import {expenses,reorganize} from '../src/campaign'
import {CAPITAL,councilPlan,councilPreview,approveAdvice,deserialize,endTurn,initialState,serialize,setCouncilOrder,tileById,type State} from '../src/game'
import {markers} from '../src/markers'
import {moveUnit} from '../src/movement'
import {goldRate,splitCompany} from '../src/realm'
import {goldLead} from '../src/resourceSites'
import {newTown} from '../src/townCity'
import {deployed} from './reserves'

const reload=(s:State)=>deserialize(serialize(s))
function companies(){
 const s=initialState(42)
 s.realm.gold=350
 s.stock.materials=800
 return deployed(s,{line:1,rider:0,battery:0})
}
it('can scout with Pioneers and multiple companies while leaving the rest under manual control',()=>{
 let s=deployed(companies(),{line:1,rider:0,battery:0})
 s=setArmyDuty(setArmyDuty(s,1,'explore'),2,'explore')
 expect(councilPreview(s).state).toEqual(s)
 s=setCouncilOrder(s,'marshal',{mode:'automate'})
 const {state:n,plans}=councilPreview(s)
 expect(plans[2].summary).toMatch(/Pioneer.*Company 1.*Company 2/)
 expect(n.realm.armies[2]).toEqual(s.realm.armies[2])
 expect(n.explored.length).toBeGreaterThan(s.explored.length)
 expect(n.stock.supplies).toBe(s.stock.supplies-4)
 expect(n.realm.gold).toBe(s.realm.gold)
 expect(n.mobilization.queue).toHaveLength(0)
 const positions=[n.scout.tile,...n.realm.armies.map(a=>a.tile)]
 expect(new Set(positions).size).toBe(4)
 expect(n.realm.armies[0].duty).toBe('explore')
 expect(n.realm.armies[1].duty).toBe('explore')
 const after=endTurn(reload(s),'auto')
 expect([after.scout.tile,...after.realm.armies.map(a=>a.tile)]).toEqual(positions)
 expect(reload(after)).toEqual(after)
 expect(s.realm.armies.every(a=>a.tile===CAPITAL)).toBe(true)
})
it('only releases a successfully moved company and keeps new formations manual',()=>{
 let s=setCouncilOrder(companies(),'marshal',{mode:'automate',priority:'standby'})
 s=setArmyDuty(setArmyDuty(s,1,'explore'),2,'intercept')
 expect(markers(s,tileById(CAPITAL,s)!).delegated).toBe(2)
 expect(moveUnit(s,1,'1,1')).toBe(s)
 const n=reload(moveUnit(s,1,'26,25'))
 expect(markers(n,tileById(CAPITAL,n)!).delegated).toBe(1)
 expect(n.realm.armies.map(a=>armyDuty(n,a))).toEqual([undefined,'intercept'])
 expect(endTurn(n,'auto').realm.armies[0].tile).toBe('26,25')
 expect(reorganize(s,1,2).realm.armies[0].duty).toBeUndefined()
 expect(splitCompany(s,1).realm.armies.at(-1)?.duty).toBeUndefined()
 const bad=JSON.parse(serialize(s))
 bad.realm.armies[1].duty='steal'
 expect(()=>deserialize(JSON.stringify(bad))).toThrow()
})
it('separates advice from approval and shares reserves and spending caps across all assignments',()=>{
 let s=setCouncilOrder(companies(),'marshal',{mode:'advise',priority:'standby'})
 s=setArmyDuty(setArmyDuty(s,1,'recover'),2,'recover')
 expect(councilPreview(s).state).toEqual(s)
 const n=approveAdvice(s,'marshal')
 expect(n.mobilization.queue.map(b=>b.reinforce)).toEqual([1])
 expect(n.realm.gold).toBe(s.realm.gold-25)
 expect(approveAdvice(n,'marshal')).toBe(n)
 s.council.marshal.budget={gold:50,supplies:20,materials:120,data:0}
 s.council.marshal.reserve.gold=s.realm.gold-49
 expect(approveAdvice(s,'marshal').mobilization.queue).toHaveLength(1)
 s.council.marshal.reserve.gold=s.realm.gold-50
 const both=approveAdvice(s,'marshal')
 expect(both.mobilization.queue.map(b=>b.reinforce)).toEqual([1,2])
 expect(both.council.marshal.spent).toEqual(s.council.marshal.budget)
 expect(both.scout).toEqual(s.scout)
})
it('automates a safe interception once and leaves manual neighbors, truces and high-risk fights alone',()=>{
 let s=companies()
 const village=Object.keys(s.realm.villages)[0]
 while(s.turn<5&&!s.campaign.forces.find(f=>f.patrol))s=endTurn(s,'auto')
 s=setCouncilOrder(s,'marshal',{mode:'automate',priority:'standby'})

 s=setArmyDuty(s,1,'intercept')
 const f=s.campaign.forces.find(f=>f.patrol)!
 const n=councilPreview(s).state
 expect(n.campaign.forces.find(f=>f.patrol)).toBeUndefined()
 expect(n.realm.villages[village].status).toBe('Neutral')
 expect(n.realm.armies[0].duty).toBe('intercept')
 expect(n.realm.armies[1]).toEqual(s.realm.armies[1])
 expect(n.realm.gold).toBe(s.realm.gold+25)
 expect(n.mobilization.queue).toHaveLength(0)
 expect(councilPreview(setArmyDuty(s,2,'intercept')).state.realm.gold).toBe(s.realm.gold+25)
 const manual=structuredClone(s)
 manual.realm.armies[0].tile=n.realm.armies[0].tile
 if(manual.realm.armies[0].tile===f.tile)manual.realm.armies[0].tile=CAPITAL
 const battle=beginBattle(manual,f.tile,1)
 expect(battle.battle).toBeDefined()
 expect(battle.realm.armies[0].duty).toBeUndefined()
 const danger=structuredClone(s)
 danger.campaign.forces.find(f=>f.patrol)!.count=100
 expect(councilPlan(danger,'marshal').summary).toMatch(/High risk/)
 f.owner=s.campaign.rivals[0].home
 s.campaign.rivals[0].pact=5
 expect(councilPreview(s).state).toEqual(s)
})
it('gives a bearing through fog and keeps first expansion affordable even with field wages',()=>{
 const s=initialState(42)
 const hint=goldLead(s)
 expect(hint).toMatch(/of Ironhaven/)
 expect(hint).not.toMatch(/\d+,\d+/)
 expect(goldRate(s)).toBe(8)
 const [a,b,c]=Object.values(s.realm.villages)
 Object.assign(a,{status:'Claimed',level:1,city:newTown()})
 expect(expenses(s).administration).toBe(4)
 expect(goldRate(s)).toBeGreaterThan(0)
 for(const v of [b,c])Object.assign(v,{status:'Claimed',level:1,city:newTown()})
 expect(expenses(s).administration).toBe(14)
})
it('shares the default allowance between scouting and recruitment and forecasts pending wages',()=>{
 const s=setArmyDuty(setCouncilOrder(initialState(42),'marshal',{mode:'automate'}),1,'recover')
 const n=councilPreview(s).state
 expect(n.scout.tile).not.toBe(CAPITAL)
 expect(n.mobilization.queue[0].reinforce).toBe(1)
 expect(n.council.marshal.spent.supplies).toBe(14)
 const lean=companies()
 lean.realm.armies[0].heavy=true
 const guard=setArmyDuty(setCouncilOrder(lean,'marshal',{mode:'automate',priority:'standby'}),1,'recover')
 expect(councilPreview(guard).state.mobilization.queue).toHaveLength(0)
 expect(councilPlan(guard,'marshal').reason).toMatch(/income positive/)
})

it('preserves legacy combat permissions independently of the new Pioneer direction',()=>{
 const s=setCouncilOrder(initialState(42),'marshal',{mode:'automate',priority:'defend',company:1,autoCombat:false})
 const n=reload(setCouncilOrder(s,'marshal',{priority:'east'}))
 expect(armyDuty(n,n.realm.armies[0])).toBe('guard')
 expect(councilPlan(n,'marshal').journeys).toHaveLength(1)
 const manual=setArmyDuty(n,1,'manual')
 expect(armyDuty(manual,manual.realm.armies[0])).toBeUndefined()
})
