import {expect,it} from 'vitest'
import {projectedDeployment} from '../src/mobilization'
import {assemble,quote} from '../src/assembly'
import {initialState,startJob,cancelJob,councilPreview,serialize,deserialize,civicPlans,income,storedFood,moveScout,endTurn} from '../src/game'
import {buildTown} from '../src/towns'
import {target,plans} from '../src/economy'
import {forecast,turnsToSave} from '../src/forecast'
import {companyWages} from '../src/roster'
import {truce} from '../src/campaign'
import {localEconomy} from '../src/townCity'
import {learn} from './researchFixtures'

const line={line:1,rider:0,battery:0}
it('projects a concrete township delay, a lost truce and the revised wage bill',()=>{
 const s=initialState(42)
 s.saving='township'
 const next=assemble(s,line),preview=forecast(s,projectedDeployment(next))
 expect(turnsToSave(s,plans.township)).toBe(12)
 expect(turnsToSave(next,plans.township)).toBe(14)
 expect(preview.warnings).toEqual(['Time to afford Township (est.) · 12 turns → 14 turns','Below 80 gold for a truce'])
 expect(preview.after.gold-preview.rate.gold).toBe(-2)
 expect(next.realm.gold).toBe(75)
 expect(next.stock.materials).toBe(180)
 expect(next.stock.supplies).toBe(230)
 expect(s.realm.armies).toHaveLength(1)
 expect(deserialize(serialize(next)).saving).toBe('township')
})

it('shows the saving time before and after spending for a claimed village, even without a pinned goal',()=>{
 const s=initialState(42),v=Object.values(s.realm.villages)[0]
 v.status='Claimed'
 s.realm.gold=200
 s.stock.materials=510
 const after=structuredClone(s)
 after.stock.materials-=150
 expect(forecast(s,after).warnings).toContain('Time to afford Township (est.) · 3 turns → 8 turns')
 v.status='Neutral'
 expect(forecast(s,after).warnings).toEqual([])
})

it('charges by role and gates recruitment on rations, including a mixed company',()=>{
 const s=learn(initialState(42),'cavalry','artillery')
 const order={line:1,rider:1,battery:1,sapper:1}
 s.realm.gold=150;s.stock.materials=380;s.stock.supplies=39
 expect(quote(s,order)).toMatchObject({cost:150,materials:380,supplies:40,error:'Need 1 more food'})
 expect(assemble(s,order)).toBe(s)
 s.stock.supplies++
 const n=assemble(s,order)
 expect(companyWages(projectedDeployment(n).realm.armies[1])).toBe(14)
 expect(n.stock.materials+n.stock.supplies+n.realm.gold).toBe(0)
})

it('holds goal funds across council roles and spends only the surplus',()=>{
 const s=initialState(42)
 Object.assign(s.council.marshal,{mode:'automate',priority:'recover',company:1})
 s.council.steward.mode='automate'
 s.saving='township'
 s.realm.gold=115;s.stock.materials=740
 const first=councilPreview(s)
 expect(first.state.stock.materials).toBe(659)
 expect(first.plans[2].reason).toContain('Saving for Township')
 s.stock.materials++
 const second=councilPreview(s).state
 expect(second.stock.materials).toBe(600)
 expect(second.realm.gold).toBe(90)
 expect(second.saving).toBe('township')
 s.stock.supplies=189
 expect(councilPreview(s).state.realm.gold).toBe(115)
})

it('protects gold when automating the market and clears goals on manual fulfillment',()=>{
 const s=learn(initialState(42),'steam','townships')
 const id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Claimed'
 s.city.progress[4]=civicPlans[4][1]
 s.realm.gold=150;s.stock.materials=620;s.stock.supplies=220
 Object.assign(s.council.steward,{mode:'automate',priority:'gold'})
 s.saving='township'
 expect(councilPreview(s).state.realm.market).toBe(false)
 const town=buildTown(s,id,'grow')
 expect(town.saving).toBeUndefined()
 expect(town.realm.gold).toBe(60)
 expect(town.stock).toMatchObject({materials:20,supplies:40})
 expect(truce(town,'19,20')).toBe(town)
 expect(buildTown(assemble(s,{...line,line:3}),id,'grow').realm.villages[id].level).toBeUndefined()
 s.saving='truce'
 expect(target(s)?.gold).toBe(80)
 expect(truce(s,'19,20').saving).toBeUndefined()
})

it('refunds the precise mixed currency cost after reload, including old jobs with no gold field',()=>{
 const s=moveScout(initialState(42),'27,25')
 s.saving='checkpoint'
 const queued=deserialize(serialize(startJob(s,'outpost','27,25')))
 expect(queued.saving).toBeUndefined()
 expect(queued.jobs[0].cost).toMatchObject({materials:120,gold:20,supplies:40})
 const refunded=cancelJob(queued,queued.jobs[0].id)
 expect(refunded.realm.gold).toBe(s.realm.gold)
 expect(refunded.stock).toEqual(s.stock)
 delete queued.jobs[0].cost.gold
 expect(cancelJob(deserialize(serialize(queued)),queued.jobs[0].id).realm.gold).toBe(80)
})

it('allocates surplus once, charges deficits in full and rewards connected towns',()=>{
 const s=initialState(42),n=endTurn(s)
 expect(n.city.growth+n.stock.supplies-s.stock.supplies).toBe(income(s).supplies)
 expect(storedFood(-20)).toBe(-20)
 const v=Object.values(s.realm.villages)[0]
 v.level=1;v.status='Claimed';v.specialization=2
 const d=localEconomy(s,v)
 expect(d.exports+d.growthFood+4).toBe(d.food)
 expect(localEconomy(s,{...v,road:['linked']}).knowledge-d.knowledge).toBe(1)
})
