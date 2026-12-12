import {expect,it} from 'vitest'
import {exercise,resolveBattle} from '../src/battle'
import {CAPITAL,deserialize,endTurn,initialState,serialize} from '../src/game'
import {confront,reserve} from '../src/realm'

it('recovers actual casualties once per turn and stops at full strength',()=>{
 const s=exercise(initialState(42)),b=s.battle!
 b.squads.find(u=>!u.enemy&&u.role==='rider')!.hp-=1
 b.squads=b.squads.filter(u=>u.enemy||u.role!=='battery')
 const n=resolveBattle(s,'Retreat')
 expect(n.realm.armies[0].casualties?.sort()).toEqual([...Array(5).fill('battery'),'rider'])
 expect(endTurn(n).troops).toBe(14)
 n.realm.armies[0].tile=CAPITAL
 let saved=deserialize(serialize(n))
 for(let count=15;count<=20;count++){
   saved=endTurn(saved)
   expect(saved.troops).toBe(count)
   expect(saved.realm.armies[0].count).toBe(count)
   expect(reserve(saved)).toBe(0)
 }
 expect(saved.realm.armies[0].roster?.filter(k=>k==='rider')).toHaveLength(5)
 expect(saved.realm.armies[0].roster?.filter(k=>k==='battery')).toHaveLength(5)
 expect(endTurn(saved).troops).toBe(20)
})
it('allows recovery at claimed villages and conquered cities after auto-resolve',()=>{
 const s=exercise(initialState(42)),id=s.battle!.target
 delete s.battle
 s.realm.armies[0].spent=0
 const n=confront(s,id,1,'Claimed')
 expect(n.troops).toBe(17)
 expect(endTurn(n).troops).toBe(18)
 n.realm.villages[id].status='Raided'
 expect(endTurn(n).troops).toBe(17)
 n.realm.cities.push('5,7')
 n.realm.armies[0].tile='5,7'
 expect(endTurn(n).troops).toBe(18)
})
