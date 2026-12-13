import {it,expect} from 'vitest'
import {initialState,deserialize,serialize,endTurn} from '../src/game'
import {blockaded,expenses,guardCost,hireGuard,treaty,threatened} from '../src/campaign'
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
