import {deployed} from './reserves'
import {it,expect} from 'vitest'
import {initialState,deserialize,serialize,endTurn} from '../src/game'
import {blockaded,expenses,guardCost,hireGuard,treaty,threatened} from '../src/campaign'
import {storedFood,setCouncilOrder,councilPlan,approveAdvice,councilPreview,CAPITAL,world,facility,income} from '../src/game'
import {factions,objective,specialize,truce,connected,forceStrength,contested} from '../src/campaign'
import {localOpportunity} from '../src/research'
import {recoverTroops,strength,goldRate} from '../src/realm'
import {newTown} from '../src/townCity'
import {learn} from './researchFixtures'
import {buildTown} from '../src/towns'

function opening(){
 let s=initialState(42)
 const id=Object.keys(s.realm.villages)[0]
 while(s.turn<5&&!threatened(s,id))s=endTurn(s)
 return {s,id}
}
it('warns for three full decisions, suspends income and trust, and restores trade once',()=>{
 const {s,id}=opening()
 s.realm.gold=300
 const start=treaty(treaty(s,id,'trade'),id,'protect')
 const later=endTurn(endTurn(start))
 expect(expenses(later).trade).toBe(4)
 const cut=deserialize(serialize(endTurn(later)))
 expect(blockaded(cut,id)).toBe(true)
 expect(expenses(cut).trade).toBe(0)
 expect(endTurn(cut).realm.villages[id].trust).toBe(2)
 expect(treaty(cut,id,'annex')).toBe(cut)
 const open=hireGuard(cut,id)
 expect(expenses(open).trade).toBe(4)
 expect(open.realm.gold).toBe(cut.realm.gold-guardCost)
 expect(open.stock).toEqual(cut.stock)
 expect(hireGuard(open,id)).toBe(open)
 expect(treaty(endTurn(open),id,'annex').realm.villages[id].status).toBe('Claimed')
})
it('prevents an ordinary purchase from bypassing the blockade and retires obsolete warnings',()=>{
 const {s,id}=opening()
 const cut=endTurn(endTurn(endTurn(s)))
 expect(treaty(cut,id,'trade')).toBe(cut)
 expect(hireGuard(cut,id).realm.villages[id].trade).toBe(true)
 cut.realm.villages[id].status='Claimed'
 expect(threatened(cut,id)).toBeUndefined()
 expect(hireGuard(cut,id)).toBe(cut)
})


it('keeps manual command, separate combat consent, and a review threshold for the Marshal',()=>{
 const {s,id}=opening()
 let n=setCouncilOrder(s,'marshal',{mode:'advise',priority:'defend'})
 expect(councilPlan(n,'marshal').status).toBe('held')
 n=setCouncilOrder(n,'marshal',{company:1})
 expect(approveAdvice(n,'marshal')).toBe(n)
 n=setCouncilOrder(n,'marshal',{autoCombat:true})
 const attack=approveAdvice(n,'marshal')
 expect(attack.realm.villages[id].trade).toBe(true)
 expect(attack.stock.materials).toBe(s.stock.materials+90)
 expect(attack.realm.gold).toBe(s.realm.gold+25)
 expect(attack.realm.armies[0].experience?.some(xp=>xp>5)).toBe(true)
 expect(attack.campaign.reports[0]).toContain('Marshal')
 expect(approveAdvice(attack,'marshal')).toBe(attack)
 n.realm.armies[0].spent++
 expect(approveAdvice(n,'marshal')).toBe(n)
 n.realm.armies[0].spent=0
 threatened(n,id)!.count=30
 expect(councilPlan(n,'marshal').summary).toMatch(/High risk/)
 expect(approveAdvice(n,'marshal')).toBe(n)
})
it('enforces gold cap, reserve, skip and exact reinforcement costs',()=>{
 const s=setCouncilOrder(initialState(42),'marshal',{mode:'automate',priority:'recover',company:1})
 const c=s.council.marshal
 c.budget.gold=24
 expect(councilPreview(s).state).toEqual(s)
 c.budget.gold=25;c.reserve.gold=76
 expect(councilPreview(s).state).toEqual(s)
 c.reserve.gold=75;c.skip=true
 expect(councilPreview(s).state).toEqual(s)
 c.skip=false
 const preview=councilPreview(s).state
 expect(preview.realm.armies).toHaveLength(1)
 expect(preview.realm.armies[0].count).toBe(15)
 expect(preview.mobilization.queue[0].reinforce).toBe(1)
 expect(preview.realm.gold).toBe(75)
 const next=endTurn(s)
 expect(next.realm.armies[0].count).toBe(20)
 expect(next.realm.gold).toBe(75+goldRate(preview))
 expect(next.stock.supplies).toBe(s.stock.supplies-10+storedFood(income(preview).supplies))
 expect(deserialize(serialize(next))).toEqual(next)
})
it('matches the recruitment forecast to the ledger and discounts strategic wounds once',()=>{
 const s=deployed(initialState(42),{line:3,rider:0,battery:0})
 const a=s.realm.armies[1]
 a.wounds=Array(15).fill(5)
 expect(strength(s,a)).toBeLessThan(strength(s,a,true))
 expect(forceStrength({tile:'26,25',goal:CAPITAL,kind:'Legion',owner:'',id:123,count:5,units:[{crew:5,role:'line',hp:5}]})).toBeCloseTo(3)
 const n=endTurn(s)
 expect(n.stock.supplies-s.stock.supplies).toBe(storedFood(income(s).supplies))
 expect(n.realm.gold-s.realm.gold).toBe(goldRate(s))
})
it('stacks Garrison and Field Medicine healing for each wounded survivor',()=>{
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 Object.assign(s.realm.villages[id],{status:'Claimed',level:1,city:newTown()})
 const n=specialize(s,id,4),a=n.realm.armies[0]
 expect(n.realm.villages[id].specialization).toBe(4)
 a.tile=id;a.wounds=Array(15).fill(8)
 recoverTroops(n)
 expect(a.wounds).toEqual(Array(15).fill(5).fill(4,10))
 const m=learn(n,'field-medicine')
 recoverTroops(m)
 expect(m.realm.armies[0].wounds).toEqual(Array(15).fill(0))
 expect(m.realm.armies[0].count).toBe(15)
 expect(specialize(n,id,0)).toBe(n)
})
it('targets distinct interests and lifts a road occupation after a truce',()=>{
 const s=learn(initialState(42),'roads'),id=Object.keys(s.realm.villages)[0]
 Object.assign(s.realm.villages[id],{status:'Claimed',level:1,city:newTown()})
 const n=buildTown(s,id,'road')
 n.outposts.push('25,26')
 n.city.online.push(world(n).find(t=>facility(t)==='Laboratory'&&n.explored.includes(t.id))!.id)
 const goals=factions.map(f=>objective(n,f.home,true,[id]))
 expect(goals[0]).toBe('25,26')
 expect(n.realm.villages[id].road).toContain(goals[1])
 expect(goals[2]).toBe(n.city.online[0])
 n.campaign.forces.push({kind:'Legion',count:20,id:99,owner:factions[1].home,tile:goals[1],goal:goals[1],occupation:2})
 expect(connected(n,id)).toBe(false)
 expect(contested(n)).toHaveLength(1)
 const linked=truce(n,factions[1].home)
 expect(connected(linked,id)).toBe(true)
 expect(contested(linked)).toEqual([])
})

it('prioritizes the village over a scout and replays the same end turn after reloading',()=>{
 const {s,id}=opening()
 const n=setCouncilOrder(s,'marshal',{mode:'automate',priority:'defend',autoCombat:true,company:1})
 n.campaign.forces.push({kind:'Scout',id:203,goal:CAPITAL,tile:'26,25',owner:factions[0].home,count:1})
 const next=endTurn(n)
 expect(next.realm.villages[id].trade).toBe(true)
 expect(next).toEqual(endTurn(deserialize(serialize(n))))
})
it('uses charted opportunities and keeps uncharted sites off discovery cards',()=>{
 const s=initialState(42)
 expect(localOpportunity(s,'mathematics')).toMatch(/lab/)
 s.explored=[CAPITAL]
 expect(localOpportunity(s,'mathematics')).toBeUndefined()
})
it('reopens an occupied extractor after three collection cycles without destroying it',()=>{
 let s=initialState(42)
 const site=world(s).find(t=>t.resource==='materials'&&s.explored.includes(t.id)&&['25,24','25,26','26,25','24,25','26,24','24,26'].includes(t.id))!.id
 s.extractors.push(site)
 const expected=income(s).materials
 s.realm.armies=[]
 s.campaign.forces.push({kind:'Legion',tile:site,id:400,goal:site,occupation:3,owner:factions[2].home,count:20})
 for(let i=0;i<3;i++){
   expect(income(s).materials).toBe(expected-15)
   s=endTurn(s)
 }
 expect(income(s).materials).toBe(expected)
 expect(s.extractors).toContain(site)
})
