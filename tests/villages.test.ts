import {expect,it} from 'vitest'
import {initialState,endTurn,income,serialize,deserialize,influence,tileById,distance,world,CAPITAL} from '../src/game'
import {confront,goldRate,march} from '../src/realm'
import {destinations} from '../src/movement'
function setup(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0],v=tileById(id,s)!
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
 expect(income(claimed).supplies-income(s).supplies).toBe(12)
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
