import {expect,it} from 'vitest'
import {CAPITAL,deserialize,district,facility,income,initialState,newWorld,restart,serialize,world,type State} from '../src/game'
import {roadImpact} from '../src/campaign'
import {advanceResearch,refitCompany,runOperation,startDiscovery} from '../src/research'
import {buildTown,townQuote} from '../src/towns'
import {localEconomy,manageTown} from '../src/townCity'
import {resettle} from '../src/transit'
import {learn} from './researchFixtures'

const reload=(s:State)=>deserialize(serialize(s))
function township(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Claimed'
 s.realm.gold=500
 s.stock.materials=1500
 s.stock.supplies=500
 return {s:buildTown(s,id,'grow'),id}
}

it('credits each lab once whether restarted before or after Ancient Data Recovery',()=>{
 const s=newWorld('quick',1013904226)
 const early=reload(restart(s,'24,25'))
 expect(early.stock.materials).toBe(s.stock.materials-120)
 expect(early.realm.gold).toBe(s.realm.gold-60)
 expect(district(early).labKnowledge).toBe(8)
 expect(early.research.blueprints??[]).toEqual([])
 const study=startDiscovery(early,'mathematics')
 expect(study.research.active?.id).toBe('mathematics')
 for(let i=0;i<5&&study.research.active;i++)advanceResearch(study,[])
 expect(study.research.active).toBeUndefined()
 const n=reload(study)
 expect(n.research.blueprints).toEqual(['administration'])
 expect(district(n).labKnowledge).toBe(15)
 expect(income(n).data-income(early).data).toBe(15)
 expect(restart(n,'24,25')).toBe(n)
 n.stock.materials=500
 n.realm.gold=500
 const second=world(n).find(t=>t.id!=='24,25'&&facility(t)==='Laboratory'&&!t.rival&&!n.campaign.camps[t.id])!
 n.scout.tile=second.id
 n.explored=world(n).map(t=>t.id)
 const later=reload(restart(n,second.id))
 expect(later.research.blueprints).toHaveLength(2)
 expect(district(later).labKnowledge).toBe(30)
})

it('decodes early labs on immediate completion with banked knowledge',()=>{
 const s=restart(newWorld('quick',1013904226),'24,25')
 s.research.bank=40
 const n=reload(startDiscovery(s,'mathematics'))
 expect(n.research.completed).toContain('mathematics')
 expect(n.research.blueprints).toEqual(['administration'])
})

it('improves an existing township road and its research specialty without rebuilding',()=>{
 const {s,id}=township()
 s.realm.villages[id].specialization=2
 expect(townQuote(s,id,'road')?.benefit).toContain('+1 knowledge')
 const linked=reload(buildTown(s,id,'road'))
 expect(roadImpact(linked,id)).toContain('2 food, 1 materials, 1 knowledge')
 expect(income(linked).data-income(s).data).toBe(1)
 learn(linked,'roads')
 expect(roadImpact(linked,id)).toContain('5 food, 2 materials, 3 knowledge')
 expect(income(linked).data-income(s).data).toBe(3)
 expect(buildTown(linked,id,'road')).toBe(linked)
})

it('allows every focus immediately and scales an existing selection with Civil Service',()=>{
 const {s,id}=township()
 const read=(n:State)=>localEconomy(n,n.realm.villages[id])
 const balanced=read(s)
 for(const [i,resource,basic,advanced] of [[1,'food',4,8],[2,'production',2,3],[3,'knowledge',2,4]] as const){
   const n=reload(manageTown(s,id,'focus',i))
   const base=balanced[resource]-(i===1?0:1)
   expect(read(n)[resource]).toBe(base+basic)
   learn(n,'civil-service')
   expect(read(n)[resource]).toBe(base+advanced)
 }
})

it('shares the trade and transfer limit and improves exports with Commerce',()=>{
 const {s,id}=township()
 const early=reload(runOperation(s,'trade'))
 expect(early.realm.gold-s.realm.gold).toBe(10)
 expect(early.stock.materials).toBe(s.stock.materials-40)
 expect(runOperation(early,'trade')).toBe(early)
 expect(resettle(early,CAPITAL,id)).toBe(early)
 early.turn++
 learn(early,'commerce')
 expect(runOperation(early,'trade').realm.gold-early.realm.gold).toBe(25)
 early.stock.materials=39
 expect(runOperation(early,'trade')).toBe(early)
})

it('moves residents without research, then halves food costs and doubles capacity',()=>{
 const {s,id}=township()
 for(const amount of [-30,0,10,60])expect(resettle(s,CAPITAL,id,amount)).toBe(s)
 const n=reload(resettle(s,CAPITAL,id))
 expect(n.stock.supplies).toBe(s.stock.supplies-60)
 expect(n.civilians).toBe(s.civilians-30)
 expect(n.realm.villages[id].city?.population).toBe(90)
 expect(runOperation(n,'trade')).toBe(n)
 learn(n,'relief')
 n.turn++
 const back=reload(resettle(n,id,CAPITAL,60))
 expect(back.civilians).toBe(n.civilians+60)
 expect(back.stock.supplies).toBe(n.stock.supplies-60)
 expect(back.realm.villages[id].city?.population).toBe(30)
 back.turn++
 expect(resettle(back,id,CAPITAL)).toBe(back)
 back.stock.supplies=29
 expect(resettle(back,CAPITAL,id)).toBe(back)
})

it('spends a fresh company’s turn on the worst wound and repairs two after Modular Fabrication',()=>{
 const s=initialState(42),a=s.realm.armies[0]
 expect(refitCompany(s,a.id,'repair')).toBe(s)
 a.wounds=Array(15).fill(1).fill(5,5,10).fill(3,10)
 a.spent=1
 expect(refitCompany(s,a.id,'repair')).toBe(s)
 a.spent=0
 const n=reload(refitCompany(s,a.id,'repair'))
 expect(n.realm.armies[0].wounds).toEqual(Array(15).fill(1).fill(0,5,10).fill(3,10))
 expect(n.stock.materials).toBe(s.stock.materials-20)
 expect(refitCompany(n,a.id,'repair')).toBe(n)
 learn(s,'modular')
 const upgraded=refitCompany(s,a.id,'repair')
 expect(upgraded.realm.armies[0].wounds).toEqual(Array(15).fill(1).fill(0,5))
 expect(upgraded.stock.materials).toBe(n.stock.materials)
})
