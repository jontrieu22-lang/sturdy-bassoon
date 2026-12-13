import {companyUnits} from '../src/roster'
import {expect,it} from 'vitest'
import {exercise,chooseDemoRoster,continuePractice,resolveBattle} from '../src/battle'
import {CAPITAL,deserialize,endTurn,initialState,serialize} from '../src/game'
import {confront,reserve} from '../src/realm'

it('permanently loses a unit and discards old replacement queues across saves',()=>{
 const s=exercise(initialState(42)),b=s.battle!
 b.squads.find(u=>!u.enemy&&u.role==='rider')!.hp-=1
 b.squads=b.squads.filter(u=>u.enemy||u.role!=='battery')
 const n=resolveBattle(s,'Retreat')
 expect(companyUnits(n.realm.armies[0])).toHaveLength(3)
 n.realm.armies[0].tile=CAPITAL
 const old=JSON.parse(serialize(n))
 old.realm.armies[0].casualties=Array(5).fill('battery')
 let saved=deserialize(JSON.stringify(old))
 expect(saved.realm.armies[0]).not.toHaveProperty('casualties')
 for(let turn=0;turn<6;turn++){
   saved=deserialize(serialize(endTurn(saved)))
   expect(saved.troops).toBe(15)
   expect(reserve(saved)).toBe(0)
   const units=companyUnits(saved.realm.armies[0])
   expect(units.map(u=>u.kind)).toEqual(['line','line','rider'])
   expect(units.every(u=>u.hp===u.max)).toBe(true)
 }
})
it('heals surviving units only at friendly settlements after auto-resolve',()=>{
 const s=exercise(initialState(42)),id=s.battle!.target
 delete s.battle
 s.realm.armies[0].spent=0
 const n=confront(s,id,1,'Claimed')
 const hp=(state:typeof n)=>companyUnits(state.realm.armies[0]).at(-1)!.hp
 expect(n.troops).toBe(20)
 expect(hp(n)).toBe(2)
 expect(hp(endTurn(n))).toBe(4)
 n.realm.villages[id].status='Raided'
 expect(hp(endTurn(n))).toBe(2)
 n.realm.cities.push('19,20')
 n.realm.armies[0].tile='19,20'
 expect(hp(endTurn(n))).toBe(4)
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

it('continues practice with the actual survivors even when two units share a role',()=>{
 const s=chooseDemoRoster(exercise(initialState(42),false,42,true),['line','line','rider'])
 const b=s.battle!
 b.squads[0].regiment=11
 b.squads[1].regiment=12
 b.squads.shift()
 const next=continuePractice(s,{},43)
 const survivors=next.battle!.squads.filter(u=>!u.enemy)
 expect(survivors.map(u=>u.role)).toEqual(['line','rider'])
 expect(survivors[0].regiment).toBe(12)
 expect(companyUnits(next.realm.armies[0])).toHaveLength(2)
})
