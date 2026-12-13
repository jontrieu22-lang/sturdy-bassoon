import {reserveStart} from './reserves'
import {kinds} from '../src/assembly'
import {improve,reinforce,specialty} from "../src/localRecruits"
import {reserve} from "../src/realm"
import {expect,it} from 'vitest'
import {initialState,endTurn,income,serialize,deserialize,influence,tileById,distance,world,CAPITAL} from '../src/game'
import {confront,goldRate,march} from '../src/realm'
import {destinations} from '../src/movement'
function setup(){
 const s=reserveStart(42),id=Object.keys(s.realm.villages)[0],v=tileById(id,s)!
 const start=world(s).find(t=>distance(t,v)===1&&distance(t,tileById(CAPITAL,s)!)===2)!
 s.realm.armies.push({id:1,tile:start.id,count:20,heavy:false,spent:0,leader:false})
 s.realm.serial=2
 return {s,id,v}
}
it('shows an encounter before combat and applies each reward only once',()=>{
 const {s,id,v}=setup()
 expect(destinations(s,1).get(id)).toBe('Encounter')
 expect(typeof march(s,s.realm.armies[0],id)).toBe('string')
 const claimed=confront(s,id,1,'Claimed')
 expect(influence(claimed,v)).toBe(true)
 expect(world(s).filter(t=>influence(claimed,t)&&!influence(s,t))).toEqual([v])
 // The company also stops paying for transport on its new home tile.
 expect(income(claimed).supplies-income(s).supplies).toBe(12+8)
 expect(claimed.realm.cities).toHaveLength(0)
 const subject=confront(s,id,1,'Subjugated')
 expect(goldRate(subject)-goldRate(s)).toBe(6)
 const raid=confront(s,id,1,'Raided')
 expect(raid.realm.gold-s.realm.gold).toBe(75)
 for(const n of [raid,claimed,subject]){
   expect(n.troops).toBe(17)
   expect(n.realm.armies[0].spent).toBe(1)
   expect(confront(n,id,1,'Raided')).toBe(n)
   expect(deserialize(serialize(n))).toEqual(n)
 }
})
it('rejects weak or distant companies',()=>{
 const {s,id}=setup()
 s.realm.armies[0].count=5
 expect(confront(s,id,1,'Claimed')).toBe(s)
 s.realm.armies[0].count=20;s.realm.armies[0].tile=CAPITAL
 expect(confront(s,id,1,'Claimed')).toBe(s)
})
it('expands only undefeated empires and never grows villages',()=>{
 let s=initialState(42)
 const before=structuredClone(s.realm.villages)
 expect(Object.keys(before)).toHaveLength(18)
 s.realm.cities.push('5,7')
 for(let i=0;i<12;i++)s=endTurn(s)
 expect(Object.values(s.realm.frontier)).toHaveLength(6)
 expect(Object.values(s.realm.frontier)).not.toContain('5,7')
 expect(s.realm.villages).toEqual(before)
 expect(Object.keys(before).every(id=>!s.realm.frontier[id])).toBe(true)
 expect(deserialize(serialize(s))).toEqual(s)
})
it('shares local recruits across visiting companies and keeps reserves and movement intact',()=>{
 const {s,id}=setup()
 s.realm.villages[id].specialty="line"
 const n=confront(s,id,1,'Claimed')
 n.realm.armies.push({...n.realm.armies[0],id:2,count:1,roster:['battery']})
 n.troops++;n.realm.serial++
 const first=reinforce(n,id,1,3)
 expect(first.realm.armies[0].spent).toBe(n.realm.armies[0].spent)
 expect(first.realm.armies[0].count).toBe(20)
 expect(first.realm.gold).toBe(n.realm.gold-15)
 expect(reserve(first)).toBe(reserve(n))
 expect(reinforce(first,id,2,3)).toBe(first)
 const second=reinforce(first,id,2,2)
 expect(second.realm.armies[1].roster).toEqual(['battery','line','line'])
 expect(second.realm.villages[id].recruits).toBe(0)
 expect(endTurn(second).realm.villages[id].recruits).toBe(1)
})
it('persists specialties and one-time improvements with capped replenishment',()=>{
 const {s,id}=setup()
 for(const v of Object.values(s.realm.villages))delete v.specialty
 const n=confront(s,id,1,'Claimed')
 const upgraded=improve(improve(n,id,'yard'),id,'depot')
 expect(improve(upgraded,id,'yard')).toBe(upgraded)
 const loaded=deserialize(serialize(upgraded))
 expect(Object.keys(loaded.realm.villages).slice(0,3).map(key=>specialty(loaded,key))).toEqual(['line','rider','battery'])
 const hired=reinforce(loaded,id,1,5)
 expect(hired.realm.gold).toBe(n.realm.gold-55-20)
 const next=endTurn(hired)
 expect(next.realm.villages[id].recruits).toBe(2)
 expect(endTurn(endTurn(next)).realm.villages[id].recruits).toBe(5)
})
it('requires a claimed village, gold and a company on the tile',()=>{
 const {s,id}=setup()
 expect(improve(s,id,'yard')).toBe(s)
 for(const status of ['Neutral','Raided','Subjugated'] as const){
   s.realm.villages[id].status=status
   expect(reinforce(s,id,1,1)).toBe(s)
 }
 s.realm.villages[id].status='Claimed'
 expect(reinforce(s,id,1,1)).toBe(s)
 s.realm.armies[0].tile=id
 s.realm.gold=0
 expect(reinforce(s,id,1,1)).toBe(s)
 expect(improve(s,id,'depot')).toBe(s)
})
it('rolls specialties independently from the army roster once per world',()=>{
 const rolls=(s:ReturnType<typeof initialState>)=>Object.values(s.realm.villages).map(v=>v.specialty)
 const s=initialState(42),types=rolls(s)
 for(const type of types)expect(kinds).toContain(type)
 expect(types).toEqual(rolls(initialState(42)))
 expect(types).not.toEqual(rolls(initialState(43)))
 expect(types).toEqual(rolls(deserialize(serialize(endTurn(s)))))
 expect(types.some((t,i)=>i>0&&t===types[i-1])).toBe(true)
})
it('restores village defenses for a second raid after exactly ten turns',()=>{
 const {s,id}=setup()
 let n=confront(s,id,1,'Raided')
 for(let left=10;left>0;left--){
   expect(n.realm.villages[id].raidTurns).toBe(left)
   expect(confront(n,id,1,'Raided')).toBe(n)
   n=endTurn(deserialize(serialize(n)))
 }
 expect(n.realm.villages[id].status).toBe('Neutral')
 const again=confront(n,id,1,'Raided')
 expect(again.realm.gold).toBe(n.realm.gold+75)
 expect(again.realm.villages[id].raidTurns).toBe(10)
})
it('charges proportional materials at villages even with a supply depot',()=>{
 const {s,id}=setup()
 const n=confront(s,id,1,'Claimed')
 const v=n.realm.villages[id]
 v.depot=true
 for(const kind of ['battery','rider'] as const){
   v.specialty=kind
   const cost=kind==='battery'?28:20
   n.stock.materials=cost*2
   expect(reinforce(n,id,1,3)).toBe(n)
   expect(reinforce(n,id,1,2).stock.materials).toBe(0)
 }
})
