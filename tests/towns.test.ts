import {it,expect} from 'vitest'
import {initialState,serialize,deserialize,influence,tileById,world,distance,income,endTurn,setCouncilOrder,councilPreview,approveAdvice} from '../src/game'
import {buildTown,townQuote,yields} from '../src/towns'

function setup(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Claimed'
 s.stock.materials=1000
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
 expect(yields(connected.realm.villages[id])).toEqual({food:35,materials:20})
 expect(income(connected).materials-income(second).materials).toBe(4)
 expect(buildTown(connected,id,'road')).toBe(connected)
 expect(deserialize(serialize(connected))).toEqual(connected)
})
it('connects to the nearest linked town without crossing uncharted land',()=>{
 const {s,id}=setup()
 const linked=buildTown(s,id,'road')
 const t=tileById(id,s)!
 const next=world(s).find(k=>distance(k,t)===1&&k.terrain!=='water'&&!s.explored.includes(k.id))!
 linked.realm.villages[next.id]={status:'Claimed',name:'Test',defense:15}
 linked.explored.push(next.id)
 expect(townQuote(linked,next.id,'road')?.road).toEqual([next.id,id])
 linked.explored=[next.id]
 expect(townQuote(linked,next.id,'road')).toBeUndefined()
})
it('respects advisor caps and approval for town projects',()=>{
 const {s,id}=setup()
 const n=setCouncilOrder(s,'steward',{priority:'towns',mode:'advise'})
 expect(endTurn(n).realm.villages[id].road).toBeUndefined()
 const approved=approveAdvice(n,'steward')
 expect(approved.realm.villages[id].road).toBeDefined()
 expect(approved.stock.materials).toBe(s.stock.materials-townQuote(s,id,'road',true)!.materials)
 const auto=setCouncilOrder(n,'steward',{mode:'automate'})
 expect(endTurn(auto).realm.villages[id].road).toBeDefined()
 auto.council.steward.budget.materials=0
 expect(councilPreview(auto).plans[0].status).toBe('held')
 expect(endTurn(auto).realm.villages[id].road).toBeUndefined()
})
