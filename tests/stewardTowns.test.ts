import {expect,it} from 'vitest'
import {conquerCapital} from '../src/campaign'
import {develop} from '../src/construction'
import {advanceConstruction,upgradeCosts} from '../src/development'
import {CAPITAL,councilPlan,councilPreview,deserialize,discover,endTurn,initialState,serialize,setCouncilOrder,approveAdvice} from '../src/game'
import {newTown,localPlans} from '../src/townCity'
import {stewardTowns} from '../src/stewardTowns'
import {setPioneerOrder} from '../src/stewardPioneers'

function realm(){
 const s=initialState(42)
 const [a,b]=Object.keys(s.realm.villages)
 for(const id of [a,b])Object.assign(s.realm.villages[id],{level:1,status:'Claimed',city:newTown()})
 s.stock.materials=s.stock.supplies=s.realm.gold=2000
 discover(s)
 return {s,a,b}
}
it.each([['gold',3],['supplies',0],['materials',1]] as const)('keeps %s projects strictly in the chosen town', (priority,index)=>{
 const {s,a,b}=realm()
 const chosen=deserialize(serialize(setCouncilOrder(s,'steward',{mode:'automate',priority,focusTown:b})))
 const preview=councilPreview(chosen)
 expect(preview.plans[0]).toMatchObject({settlement:b,local:{index,action:'build'}})
 expect(preview.state.realm.villages[b].city?.active).toBe(index)
 expect(preview.state.realm.villages[a]).toEqual(s.realm.villages[a])
 expect(preview.state.city).toEqual(s.city)
 const next=deserialize(serialize(endTurn(chosen)))
 expect(next.realm.villages[b].city!.progress[index]).toBeGreaterThan(0)
 expect(councilPlan(next,'steward').status).toBe('held')
 next.realm.villages[b].status='Occupied'
 expect(councilPlan(next,'steward').summary).toMatch(/unavailable/)
 expect(councilPreview(next).state.city).toEqual(next.city)
})
it('rotates across towns, captured cities and Ironhaven only when a project is accepted',()=>{
 const {s,a,b}=realm(),id=s.campaign.rivals[0].home
 conquerCapital(s,id)
 discover(s)
 expect(stewardTowns(s).map(t=>t.id)).toEqual([CAPITAL,a,b,id])
 let n=setCouncilOrder(s,'steward',{priority:'gold',mode:'advise'})
 expect(councilPreview(n).state.council.steward.lastTown).toBeUndefined()
 expect(councilPlan(n,'steward').settlement).toBe(a)
 n=approveAdvice(n,'steward')
 expect(n.council.steward.lastTown).toBe(a)
 n=setCouncilOrder(endTurn(n),'steward',{mode:'automate'})
 for(const target of [b,id,CAPITAL]){
   expect(councilPlan(n,'steward').settlement).toBe(target)
   n=deserialize(serialize(endTurn(n)))
   expect(n.council.steward.lastTown).toBe(target)
 }
 expect(n.realm.captured[id].active).toBe(3)
 expect(n.city.active).toBe(5)
})
it('leaves busy construction alone, and a capital-only order cannot develop a village',()=>{
 const {s,a,b}=realm()
 const busy=develop(s,a,0,'build',0)
 const any=setCouncilOrder(busy,'steward',{priority:'materials',mode:'automate'})
 expect(councilPlan(any,'steward').settlement).toBe(b)
 const n=councilPreview(setCouncilOrder(any,'steward',{focusTown:CAPITAL})).state
 expect(n.city.active).toBe(1)
 expect(n.realm.villages).toEqual(busy.realm.villages)
 expect(()=>setCouncilOrder(s,'steward',{focusTown:'invalid'})).toThrow()
})
it('upgrades a completed local building without paying twice and obeys gold and material caps',()=>{
 const {s,a}=realm()
 const started=develop(s,a,1,'build',0)
 advanceConstruction(started.realm.villages[a].city!,localPlans,32)
 const auto=setCouncilOrder(started,'steward',{priority:'materials',focusTown:a,mode:'automate'})
 const cost=upgradeCosts[0]
 for(const patch of [{gold:cost.gold-1},{materials:cost.materials-1}]){
   const limited=setCouncilOrder(auto,'steward',{budget:{...auto.council.steward.budget,...patch}})
   expect(councilPreview(limited).state).toEqual(limited)
 }
 const n=councilPreview(auto).state
 expect(n.realm.gold).toBe(auto.realm.gold-cost.gold)
 expect(n.stock.materials).toBe(auto.stock.materials-cost.materials)
 expect(n.council.steward.spent).toMatchObject({gold:cost.gold,materials:cost.materials})
 advanceConstruction(n.realm.villages[a].city!,localPlans,cost.production)
 expect(deserialize(serialize(n)).realm.villages[a].city?.development.lots[1].level).toBe(2)
})
it('grows only the selected village and runs a separate Pioneer search in the same order',()=>{
 const {s,a,b}=realm()
 for(const id of [a,b]){
   delete s.realm.villages[id].city
   delete s.realm.villages[id].level
 }
 const order=setPioneerOrder(s,0,{task:'claim',kind:'materials',area:'any',center:CAPITAL,radius:3})
 const auto=setCouncilOrder(order,'steward',{mode:'automate',priority:'balanced',focusTown:b,
   budget:{gold:105,materials:540,supplies:184,data:0}})
 const {state:n}=councilPreview(auto)
 expect(n.realm.villages[a].level).toBeUndefined()
 expect(n.realm.villages[b].level).toBe(1)
 expect(n.council.steward.lastTown).toBe(b)
 expect(n.claims).toEqual(['26,23'])
 expect(n.council.steward.spent).toMatchObject({gold:105,materials:540,supplies:184})
})
