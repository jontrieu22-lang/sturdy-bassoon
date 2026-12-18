import {reserveStart} from './reserves'
import {enqueueUnit,enqueuePioneer} from '../src/assembly'
import {centers,capacityAt,buildWorks} from '../src/mobilization'
import {manageTown} from '../src/townCity'
import {buildTown} from '../src/towns'
import {learn} from './researchFixtures'
import {expect,it} from 'vitest'
import {initialState,endTurn,income,serialize,deserialize,influence,tileById,distance,world,CAPITAL} from '../src/game'
import {confront,march} from '../src/realm'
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
 const claimed=confront(s,id,1)
 expect(influence(claimed,v)).toBe(true)
 expect(world(s).filter(t=>influence(claimed,t)&&!influence(s,t))).toEqual([v])
 // The village exports food. The field surcharge is paid in gold.
 expect(income(claimed).supplies-income(s).supplies).toBe(12)
 expect(claimed.realm.cities).toHaveLength(0)
 expect(claimed.realm.gold-s.realm.gold).toBe(25)
 expect(claimed.stock.materials-s.stock.materials).toBe(60)
 expect(claimed.troops).toBe(20)
 expect(claimed.realm.armies[0]).toMatchObject({spent:1,tile:id})
 expect(confront(claimed,id,1)).toBe(claimed)
 expect(deserialize(serialize(claimed))).toEqual(claimed)
})
it('rejects weak or distant companies',()=>{
 const {s,id}=setup()
 s.realm.armies[0].count=5
 expect(confront(s,id,1)).toBe(s)
 s.realm.armies[0].count=20;s.realm.armies[0].tile=CAPITAL
 expect(confront(s,id,1)).toBe(s)
})
it('expands only undefeated empires and never grows villages',()=>{
 let s=initialState(42)
 const before=structuredClone(s.realm.villages)
 expect(Object.keys(before)).toHaveLength(28)
 s.realm.cities.push('19,20')
 for(let i=0;i<12;i++)s=endTurn(s,'auto')
 expect(Object.values(s.realm.frontier)).toHaveLength(12)
 expect(Object.values(s.realm.frontier)).not.toContain('19,20')
 expect(Object.keys(s.realm.villages)).toEqual(Object.keys(before))
 expect(Object.values(s.realm.villages).every(v=>!v.level&&!v.city)).toBe(true)
 expect(Object.keys(before).every(id=>!s.realm.frontier[id])).toBe(true)
 expect(deserialize(serialize(s))).toEqual(s)
})
it('heals a visiting company on a claim without generating extra troops',()=>{
 const {s,id}=setup()
 const n=confront(s,id,1),a=n.realm.armies[0]
 a.wounds=Array(a.count).fill(4)
 const next=endTurn(n),healed=next.realm.armies[0]
 expect(healed.tile).toBe(id)
 expect(healed.wounds?.every(damage=>damage<4)).toBe(true)
 expect(healed.count).toBe(a.count)
 expect(next.mobilization.queue).toEqual([])
})
it('removes legacy village hires and improvements on load, keeping the army and its town intact',()=>{
 const {s,id}=setup()
 const n=confront(s,id,1)
 const saved=JSON.parse(serialize(n))
 Object.assign(saved.realm.villages[id],{specialty:'battery',recruits:5,yard:true,depot:true})
 const restored=deserialize(JSON.stringify(saved))
 expect(restored).toEqual(n)
 expect(endTurn(restored).realm.villages[id]).not.toHaveProperty('recruits')
})
it('unlocks plots, roads and the standard training queue only after the township upgrade',()=>{
 const {s,id}=setup()
 learn(s,'roads','commerce')
 s.stock.materials=2400;s.realm.gold=500;s.stock.supplies=1000
 const v=s.realm.villages[id]
 expect(v).not.toHaveProperty('specialty')
 expect(enqueueUnit(s,'line',id)).toBe(s)
 v.status='Claimed'
 expect(centers(s)).not.toContain(id)
 expect(capacityAt(s,id).points).toBe(0)
 expect(enqueueUnit(s,'line',id)).toBe(s)
 expect(enqueuePioneer(s,id)).toBe(s)
 expect(manageTown(s,id,'active',1)).toBe(s)
 expect(buildTown(s,id,'road')).toBe(s)
 const town=buildTown(s,id,'grow')
 expect(centers(town)).toContain(id)
 expect(buildWorks(town,id)).toBe(town)
 expect(manageTown(town,id,'active',1).realm.villages[id].city?.active).toBe(1)
 expect(enqueueUnit(town,'battery',id)).toBe(town)
 const linked=buildTown(town,id,'road')
 expect(capacityAt(linked,id).points).toBe(2)
 const queued=enqueuePioneer(enqueueUnit(linked,'line',id),id)
 expect(queued.realm.villages[id].city?.population).toBe(54)
 expect(queued.realm.armies).toEqual(s.realm.armies)
 const next=endTurn(deserialize(serialize(queued)))
 expect(next.realm.armies.at(-1)).toMatchObject({tile:id,count:5})
 expect(next.mobilization.queue).toHaveLength(1)
 const industrial=buildTown(next,id,'grow')
 expect(capacityAt(industrial,id).points).toBe(3)
 expect(endTurn(industrial).mobilization.queue).toHaveLength(0)
})
it.each(['Raided','Subjugated'])('keeps a previously %s village without paying new rewards on load',status=>{
 const {s,id}=setup()
 const saved=JSON.parse(serialize(s))
 Object.assign(saved.realm.villages[id],{status,raids:1,raidTurns:1,trade:false,protected:false,trust:0})
 const restored=deserialize(JSON.stringify(saved))
 expect(restored.realm.villages[id]).toEqual({...s.realm.villages[id],status:'Claimed'})
 expect(restored.campaign.milestones.outreach).toBe(s.turn)
 expect(restored.realm.gold).toBe(s.realm.gold)
 expect(restored.stock).toEqual(s.stock)
 expect(deserialize(serialize(restored))).toEqual(restored)
 expect(endTurn(restored).realm.villages[id].status).toBe('Claimed')
})
