import {learn} from './researchFixtures'
import {it,expect} from 'vitest'
import {initialState,facility,world,moveScout,income,restart,serialize,deserialize,district,endTurn,startJob,blocked} from '../src/game'
import {strength,goldRate} from '../src/realm'
it('restarts each controlled facility remotely once and keeps both bonuses',()=>{
 let s=learn(initialState(42),'mathematics')
 const local=world(s).filter(t=>s.explored.includes(t.id))
 const lab=local.find(t=>facility(t)==='Laboratory'&&Math.abs(t.q-25)<=1&&Math.abs(t.r-25)<=1)!
 expect(s.scout.tile).not.toBe(lab.id)
 const n=restart(s,lab.id)
 expect(n.scout).toEqual(s.scout)
 expect(income(n).data-income(s).data).toBe(15)
 expect(restart(n,lab.id)).toBe(n)
 expect(n.realm.gold).toBe(40)
 expect(n.stock.materials).toBe(120)
 const f=local.find(t=>facility(t)==='Foundry'&&Math.max(Math.abs(t.q-25),Math.abs(t.r-25),Math.abs(t.r+t.q-50))===2)!
 s=moveScout(endTurn(n),f.id)
 expect(restart(s,f.id)).toBe(s)
 s=endTurn(endTurn(startJob(s,'outpost',f.id)))
 s.scout={tile:lab.id,moves:0}
 s.realm.gold=80;s.stock.materials=150
 expect(restart({...s,realm:{...s.realm,gold:79}},f.id).city.online).not.toContain(f.id)
 const active=restart(s,f.id)
 expect(active.scout).toEqual(s.scout)
 expect(active.stock.materials).toBe(0)
 expect(active.realm.gold).toBe(s.realm.gold-80)
 expect(district(active).production-district(s).production).toBe(5)
 expect(deserialize(serialize(active))).toEqual(active)
})
it('requires a connection and charges upkeep for local support',()=>{
 const s=learn(initialState(42),'mathematics')
 const far=moveScout(endTurn(moveScout(s,'27,25')),'29,25')
 expect(blocked(far,'outpost',far.scout.tile)).toMatch(/Connect/)
 const n=endTurn(endTurn(startJob(moveScout(s,'27,25'),'outpost','27,25')))
 expect(goldRate(n)).toBe(goldRate(s)-4)
 const a={id:1,tile:'28,25',count:50,heavy:false,leader:false,spent:0}
 expect(strength(n,a)).toBe(55)
 expect(strength(n,{...a,tile:'29,25'})).toBe(50)
})
