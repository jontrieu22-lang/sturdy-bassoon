import {assessment} from '../src/tax'
import {learn} from './researchFixtures'
import {manageTown,localEconomy} from "../src/townCity"
import {goldRate} from "../src/realm"
import {it,expect} from 'vitest'
import {initialState,serialize,deserialize,influence,tileById,world,distance,income,endTurn,setCouncilOrder,councilPreview,approveAdvice} from '../src/game'
import {buildTown,townQuote,yields} from '../src/towns'

function setup(){
 const s=learn(initialState(42),'commerce','civil-service'),id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Claimed'
 s.realm.gold=300;s.stock.materials=2000;s.stock.supplies=1000
 return {s,id}
}
it('grows borders in two stages and applies the network multiplier once',()=>{
 const {s,id}=setup(),t=tileById(id,s)!
 const first=buildTown(s,id,'grow'),second=buildTown(first,id,'grow')
 for(const [i,state] of [s,first,second].entries()){
   const ring=world(s).filter(k=>distance(t,k)===i&&!influence(s,k))
   if(i)expect(ring.some(k=>influence(state,k))).toBe(true)
 }
 expect(buildTown(second,id,'grow')).toBe(second)
 const connected=buildTown(second,id,'road')
 expect(yields(connected,connected.realm.villages[id])).toEqual({food:35,materials:20})
 expect(income(connected).materials-income(second).materials).toBe(4)
 expect(buildTown(connected,id,'road')).toBe(connected)
 expect(deserialize(serialize(connected))).toEqual(connected)
})
it('connects to the nearest linked town without crossing uncharted land',()=>{
 const {s,id}=setup()
 const linked=buildTown(buildTown(s,id,'grow'),id,'road')
 const t=tileById(id,s)!
 const next=world(s).find(k=>distance(k,t)===1&&k.terrain!=='water'&&!s.explored.includes(k.id))!
 linked.realm.villages[next.id]={status:'Claimed',level:1,name:'Test',defense:15}
 linked.explored.push(next.id)
 expect(townQuote(linked,next.id,'road')?.road).toEqual([next.id,id])
 linked.explored=[next.id]
 expect(townQuote(linked,next.id,'road')).toBeUndefined()
})
it('respects advisor caps and approval for town projects',()=>{
 const {s,id}=setup()
 const n=setCouncilOrder(buildTown(s,id,'grow'),'steward',{priority:'towns',mode:'advise'})
 expect(endTurn(n).realm.villages[id].road).toBeUndefined()
 const approved=approveAdvice(n,'steward')
 expect(approved.realm.villages[id].road).toBeDefined()
 expect(approved.stock.materials).toBe(n.stock.materials-townQuote(n,id,'road',true)!.materials)
 const auto=setCouncilOrder(n,'steward',{mode:'automate'})
 expect(endTurn(auto).realm.villages[id].road).toBeDefined()
 auto.council.steward.budget.materials=0
 expect(councilPreview(auto).plans[0].status).toBe('held')
 expect(endTurn(auto).realm.villages[id].road).toBeUndefined()
})
it('requires the full founding price and respects both steward limits',()=>{
 const {s,id}=setup()
 expect(townQuote(s,id,'grow')).toMatchObject({materials:600,supplies:180})
 s.stock.supplies=179
 expect(buildTown(s,id,'grow')).toBe(s)
 s.stock.supplies=180;s.stock.materials=599
 expect(buildTown(s,id,'grow')).toBe(s)
 s.stock.materials=600
 const founded=buildTown(s,id,'grow')
 expect(founded.stock).toMatchObject({materials:0,supplies:0})
 expect(founded.realm.villages[id].city?.population).toBe(60)
 s.stock.materials=1200;s.stock.supplies=500
 const auto=setCouncilOrder(s,'steward',{priority:'towns',mode:'automate'})
 expect(councilPreview(auto).plans[0].status).toBe('held')
 auto.council.steward.budget.materials=540
 expect(councilPreview(auto).plans[0].status).toBe('held')
 auto.council.steward.budget.supplies=180
 expect(councilPreview(auto).plans[0].status).toBe('held')
 auto.council.steward.budget.gold=90
 expect(councilPreview(auto).state.realm.villages[id].level).toBe(1)
})
it('runs independent town production, growth, treasury income and upgrades',()=>{
 const {s,id}=setup()
 expect(manageTown(s,id,'active',0)).toBe(s)
 s.city.active=0
 let n=buildTown(s,id,'grow')
 n=manageTown(n,id,'focus',2)
 n=endTurn(manageTown(n,id,'active',1))
 expect(n.city.progress[0]).toBeGreaterThan(0)
 expect(n.realm.villages[id].city?.progress[1]).toBe(7)
 n=deserialize(serialize(endTurn(manageTown(n,id,'active',3))))
 expect(n.realm.villages[id].city?.progress).toEqual([0,14,0,0])
 expect(n.realm.villages[id].city?.development.queue).toEqual([3])
 const before=goldRate(n)-assessment(n).gold
 for(let i=0;i<8;i++)n=endTurn(n,'auto')
 expect(goldRate(n)-assessment(n).gold).toBe(before+10)
 expect(n.realm.villages[id].city?.growth).toBe(80)
 n.realm.villages[id].city!.growth=172
 n=endTurn(n,'auto')
 expect(n.realm.villages[id].city?.population).toBe(120)
 const next=buildTown(n,id,'grow')
 expect(next.realm.villages[id].level).toBe(2)
 expect(next.realm.villages[id].city).toEqual(n.realm.villages[id].city)
 expect(localEconomy(next,next.realm.villages[id]).gold).toBe(10)
})
