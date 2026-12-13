import {companyUnits} from '../src/roster'
import {expect,it} from 'vitest'
import {exercise,resolveBattle} from '../src/battle'
import {CAPITAL,deserialize,endTurn,initialState,serialize} from '../src/game'
import {confront,reserve} from '../src/realm'

it('recovers actual casualties once per turn and stops at full strength',()=>{
 const s=exercise(initialState(42)),b=s.battle!
 b.squads.find(u=>!u.enemy&&u.role==='rider')!.hp-=1
 b.squads=b.squads.filter(u=>u.enemy||u.role!=='battery')
 const n=resolveBattle(s,'Retreat')
 expect(n.realm.armies[0].casualties?.sort()).toEqual(Array(5).fill('battery'))
 expect(endTurn(n).troops).toBe(15)
 n.realm.armies[0].tile=CAPITAL
 let saved=deserialize(serialize(n))
 for(let count=16;count<=20;count++){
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

it('heals each injured unit at claimed villages, caps health and preserves injuries in the field',()=>{
 const s=exercise(initialState(42)),b=s.battle!
 for(const u of b.squads)if(!u.enemy)u.hp-=3
 const n=deserialize(serialize(resolveBattle(s,'Retreat'))),id=b.target
 const health=(state:typeof n)=>companyUnits(state.realm.armies[0]).map(u=>u.hp)
 expect(health(endTurn(n))).toEqual([5,7,7,9])
 n.realm.armies[0].tile=id
 n.realm.villages[id].status='Claimed'
 const first=endTurn(n)
 expect(health(first)).toEqual([7,9,9,11])
 expect(health(endTurn(first))).toEqual([8,10,10,12])
 expect(first.troops).toBe(n.troops)
})

it('converts old mid-battle saves once without restoring lost crew',()=>{
 const s=exercise(initialState(42))
 const rider=s.battle!.squads.find(u=>!u.enemy&&u.role==='rider')!
 delete rider.crew
 rider.hp=3
 const restored=deserialize(serialize(s))
 const again=deserialize(serialize(restored))
 for(const state of [restored,again]){
   expect(state.battle!.squads.find(u=>u.id===rider.id)).toMatchObject({crew:3,hp:7})
 }
 expect(resolveBattle(again,'Retreat').troops).toBe(s.troops-2)
})
