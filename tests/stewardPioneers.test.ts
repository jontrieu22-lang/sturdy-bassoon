import {expect,it} from 'vitest'
import {CAPITAL,approveAdvice,councilPlan,councilPreview,deserialize,endTurn,groundRoutes,initialState,moveScout,serialize,setCouncilOrder} from '../src/game'
import {managed,type StewardAssignment} from '../src/pioneers'
import {claimPrice} from '../src/resourceSites'
import {setPioneerOrder} from '../src/stewardPioneers'

const order:StewardAssignment={task:'claim',center:CAPITAL,radius:6,area:'frontier',kind:'materials'}
function opening(){
 const start=initialState(42)
 const id=Object.keys(start.resourceSites).find(k=>start.resourceSites[k]==='materials'&&groundRoutes(start).has(k))!
 const s=setCouncilOrder(setPioneerOrder(start,0,order),'steward',{mode:'automate',priority:'pioneers'})
 return {s,id}
}

it('pays once on arrival even with no moves left and keeps the assignment on reload',()=>{
 const {s,id}=opening()
 const {state:n,plans}=councilPreview(s)
 expect(plans[0]).toMatchObject({status:'ready',cost:{supplies:4,gold:claimPrice}})
 expect(s.claims).toEqual([])
 expect(n.scout).toMatchObject({tile:id,moves:0})
 expect(n.claims).toEqual([id])
 expect(n.realm.gold).toBe(s.realm.gold-claimPrice)
 expect(n.stock.supplies).toBe(s.stock.supplies-4)
 expect(n.council.steward.spent).toEqual(plans[0].cost)
 const next=deserialize(serialize(endTurn(s)))
 expect(next.claims).toEqual(n.claims)
 expect(next.scout.steward).toEqual(order)
 expect(next.jobs).toEqual([])
 expect(next.city.active).toBe(-1)
})
it('uses only charted targets, walks to a distant matching mine and ignores a closer alloy mine',()=>{
 const {s}=opening()
 const gold=setPioneerOrder(s,0,{...order,kind:'gold'})
 const target='28,24'
 gold.resourceSites[target]='gold'
 const hidden=councilPreview(gold).state
 const other=structuredClone(gold)
 delete other.resourceSites[target]
 expect(hidden.scout.tile).toBe(councilPreview(other).state.scout.tile)
 expect(hidden.claims).toEqual([])
 gold.explored.push(target)
 const halfway=endTurn(gold)
 expect(halfway.claims).toEqual([])
 expect(groundRoutes(halfway).has(target)).toBe(true)
 expect(endTurn(halfway).claims).toEqual([target])
})
it('filters by area, resource and fixed search radius and never buys on Explore',()=>{
 const {s,id}=opening()
 for(const patch of [{area:'controlled'},{kind:'gold',radius:2},{radius:1}] as const){
   const n=councilPreview(setPioneerOrder(s,0,{...order,...patch})).state
   expect(n.claims).toEqual([])
   expect(n.scout.tile).toBe(CAPITAL)
 }
 const n=councilPreview(setPioneerOrder(s,0,{...order,task:'explore'})).state
 expect(n.explored.length).toBeGreaterThan(s.explored.length)
 expect(n.realm.gold).toBe(s.realm.gold)
 expect(n.claims).toEqual([])
 const pinned=setPioneerOrder(s,0,{...order,center:id,radius:1})
 expect(councilPreview(pinned).state.claims).toEqual([id])
 s.outposts=[id]
 expect(councilPreview(s).state.claims).toEqual([])
 expect(councilPreview(setPioneerOrder(s,0,{...order,area:'controlled'})).state.claims).toEqual([id])
})
it('holds for reserves, caps, skipped turns and manual moves, without falling back to the Marshal',()=>{
 const {s}=opening()
 const both=setCouncilOrder(s,'marshal',{mode:'automate'})
 for(const patch of [{skip:true},{mode:'off' as const},{budget:{...s.council.steward.budget,gold:14}},
   {reserve:{...s.council.steward.reserve,gold:s.realm.gold}},{budget:{...s.council.steward.budget,supplies:3}}]){
   const n=councilPreview(setCouncilOrder(both,'steward',patch)).state
   expect(n.scout.tile).toBe(CAPITAL)
   expect(n.claims).toEqual([])
   expect(n.stock).toEqual(s.stock)
 }
 expect(managed(both,0)).toBe(true)
 const manual=moveScout(both,'26,25')
 expect(managed(manual,0)).toBe(false)
 expect(endTurn(endTurn(manual)).scout.tile).toBe('26,25')
})
it('combines development and journeys under one allowance and charges only when advice is approved',()=>{
 const {s,id}=opening()
 const advise=setCouncilOrder(s,'steward',{priority:'gold',mode:'advise'})
 expect(councilPreview(advise).state).toEqual(advise)
 const plan=councilPlan(advise,'steward')
 const n=approveAdvice(advise,'steward')
 expect(n.claims).toEqual([id])
 expect(n.city.active).toBe(5)
 expect(n.stock.materials).toBe(s.stock.materials-plan.cost.materials)
 expect(n.council.steward.spent).toEqual(plan.cost)
 expect(approveAdvice(n,'steward')).toBe(n)
})
it('keeps distinct assignments across leaders and prevents duplicate claims',()=>{
 const {s,id}=opening()
 s.extraPioneers=[{tile:CAPITAL,moves:2},{tile:CAPITAL,moves:2}]
 const pair=setPioneerOrder(setPioneerOrder(s,-1,order),-2,'marshal')
 const {state:n,plans}=councilPreview(setCouncilOrder(pair,'marshal',{mode:'automate'}))
 expect(n.claims).toEqual([id])
 expect(plans[0].cost.gold).toBe(claimPrice)
 expect(plans[0].journeys?.map(j=>j.unit)).toEqual([0,-1])
 expect(plans[2].journeys?.map(j=>j.unit)).toEqual([-2])
 expect(n.extraPioneers?.every(p=>p.tile!==id)).toBe(true)
})
it('rejects invalid orders and refuses defended or occupied sites',()=>{
 const {s,id}=opening()
 for(const patch of [{center:'0,0'},{radius:0},{kind:'bogus'},{area:'bogus'},{task:'attack'}]){
   const bad={...order,...patch} as StewardAssignment
   expect(setPioneerOrder(s,0,bad)).toBe(s)
   expect(()=>deserialize(serialize({...s,scout:{...s.scout,steward:bad}}))).toThrow()
 }
 s.realm.frontier[id]='19,20'
 expect(councilPreview(s).state.claims).toEqual([])
 delete s.realm.frontier[id]
 s.campaign.forces.push({tile:id,owner:'19,20',count:1,kind:'Scout',id:s.campaign.serial++,goal:CAPITAL})
 expect(councilPreview(s).state.claims).toEqual([])
})
