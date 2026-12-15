import {regimentLabel} from '../src/roster'
import {splitCompany} from '../src/realm'
import {learn} from './researchFixtures'
import {beginBattle,squadName} from '../src/battle'
import {deployed} from './reserves'
import {expect,it} from 'vitest'
import {companyHealth} from '../src/armyStatus'
import {exercise,resolveBattle,renameSquad} from '../src/battle'
import {initialState,serialize,deserialize} from '../src/game'
import {promote,reorganize} from '../src/campaign'

it('reports current and possible health of surviving units',()=>{
 const a=initialState(42).realm.armies[0]
 a.wounds=[...Array(5).fill(3),...Array(5).fill(0),...Array(5).fill(12)]
 const result=companyHealth(a)
 expect(result).toMatchObject({hp:20,max:35,wounded:2,veterans:0})
 expect(result.units.map(u=>[u.code,u.hp,u.max,u.rank])).toEqual([
   ['M1',7,10,'Recruit'],['M2',10,10,'Recruit'],['S1',3,15,'Recruit']
 ])
 expect(result.units.every(u=>!u.nickname)).toBe(true)
})

it('shows saved veteran names, ranks and damage after combat and reload',()=>{
 const s=exercise(initialState(42)),b=s.battle!
 const unit=b.squads.find(u=>!u.enemy&&u.role==='rider')!
 unit.hp=13-2
 unit.xp=Array(5).fill(50)
 s.battle=renameSquad(b,unit.id,'Brass Guard')
 const n=deserialize(serialize(resolveBattle(s,'Retreat')))
 const a=n.realm.armies[0],snapshot=serialize(n)
 const status=companyHealth(a)
 expect(status.veterans).toBe(1)
 expect(status.units.find(u=>u.kind==='rider')).toMatchObject({
   nickname:'Brass Guard',code:'C1',rank:'Veteran',hp:11,max:13
 })
 expect(status.units.find(u=>u.kind==='battery')?.code).toBe('A1')
 expect(serialize(n)).toBe(snapshot)
})

it('keeps saved names with their role after a merge and labels unnamed veterans',()=>{
 const s=deployed(initialState(42),{line:1,rider:0,battery:0})
 const a=s.realm.armies[1]
 a.honors=Array(5).fill({nickname:'Foundry Guard',specialty:'Scout'})
 for(let i=0;i<10;i++)promote(a)
 const n=reorganize(s,2,1)
 const company=n.realm.armies[0]
 for(let i=0;i<10;i++)promote(company)
 const {units,veterans}=companyHealth(company)
 expect(veterans).toBe(4)
 expect(units.map(u=>u.code)).toEqual(['M1','M2','S1','M3'])
 expect(units.at(-1)).toMatchObject({nickname:'Foundry Guard',rank:'Elite',specialty:'Scout',xp:100})
 expect(units[0]).toMatchObject({rank:'Veteran',nickname:'Kestrel'})
})

it('uses combat rank thresholds and reports the fewest XP needed for a promotion',()=>{
 const a=initialState(42).realm.armies[0]
 expect(companyHealth(a).units[0].promotion).toEqual({name:'Seasoned',target:25,remaining:25})
 a.experience=[...Array(5).fill(25),...Array(5).fill(98),...Array(5).fill(195)]
 const status=companyHealth(a)
 expect(status.units.map(u=>u.promotion)).toEqual([
   {name:'Veteran',target:50,remaining:25},
   {name:'Elite',target:100,remaining:2},
   {name:'Legendary',target:200,remaining:5}
 ])
 expect(status.closest?.code).toBe('M2')
 a.experience=[...Array(5).fill(200),...Array(10).fill(230)]
 expect(companyHealth(a).closest?.promotion).toEqual({name:'Legendary II',target:250,remaining:20})
 a.experience=Array(15).fill(500)
 const maxed=companyHealth(a)
 expect(maxed.closest).toBeUndefined()
 expect(maxed.units.every(u=>u.rank==='Immortal'&&!u.promotion)).toBe(true)
 expect(maxed.units[1].xp).toBe(500)
})

it('retains regiment numbers through merges, transfers, battles and saves until units earn names',()=>{
 const s=deployed(initialState(42),{line:1,rider:0,battery:0})
 const n=reorganize(s,2,1)
 expect(companyHealth(n.realm.armies[0]).units.map(u=>u.designation)).toEqual(['1st Laser','2nd Laser','3rd Sapper','4th Laser'])
 const split=splitCompany(learn(n,'militia'),1)
 expect(companyHealth(split.realm.armies[1]).units[1].designation).toBe('4th Laser')
 const after=reorganize(split,3,1,'line')
 const scenario=exercise(initialState(42))
 const target=scenario.battle!.target
 after.realm.armies[0].tile=scenario.realm.armies[0].tile
 after.explored=scenario.explored
 const started=beginBattle(after,target,1),b=started.battle!
 const first=b.squads[0],fourth=b.squads.find(u=>u.regiment===4)!
 expect(squadName(fourth)).toBe('4th Laser')
 expect(renameSquad(b,first.id,'Early name')).toBe(b)
 b.squads=b.squads.filter(u=>u.id!==first.id)
 const held=deserialize(serialize(resolveBattle(started,'Retreat')))
 expect(companyHealth(held.realm.armies[0]).units.map(u=>u.designation)).toEqual(['2nd Laser','4th Laser'])
 expect([11,12,13,15,21,22,23].map(i=>regimentLabel('line',i))).toEqual(['11th Laser','12th Laser','13th Laser','15th Laser','21st Laser','22nd Laser','23rd Laser'])
})
