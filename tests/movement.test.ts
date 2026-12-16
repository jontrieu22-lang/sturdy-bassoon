import {visibleForce} from '../src/campaign'
import {fieldReports} from '../src/intelligence'
import {reserveStart} from './reserves'
import {speed} from "../src/realm"
import {expect,it,vi} from 'vitest'
import {CAPITAL,initialState,tileById,endTurn,serialize,deserialize} from '../src/game'
import {resolveBattle} from '../src/battle'
import {interceptScout,scoutApproach,destinations,moveUnit,tokenUnit} from '../src/movement'

it('separates companies on the same hex and enforces their movement budgets',()=>{
 const s=reserveStart(42)
 for(const id of [1,2])s.realm.armies.push({tile:CAPITAL,id,spent:0,count:10,leader:false,heavy:true})
 expect(tokenUnit(s,CAPITAL,false)).toBeUndefined()
 expect(tokenUnit(s,CAPITAL,true)).toBe(0)
 expect(destinations(s,2).size).toBeGreaterThan(6)
 const n=moveUnit(s,2,'26,25')
 expect(n.realm.armies.map(a=>a.tile)).toEqual([CAPITAL,'26,25'])
 expect(tokenUnit(n,CAPITAL,false)).toBe(1)
 expect(n.scout.tile).toBe(CAPITAL)
 const end=moveUnit(n,2,'27,25')
 expect(destinations(end,2).size).toBe(0)
 expect(moveUnit(end,2,'26,25')).toBe(end)
 expect(moveUnit(s,0,'0,0')).toBe(s)
})

it('selecting the Pioneer only previews costs until the destination is chosen',()=>{
 const s=initialState(42),unit=tokenUnit(s,CAPITAL,true)!
 const range=destinations(s,unit)
 expect(range.get('27,25')).toBe('2 moves')
 expect(range.has(CAPITAL)).toBe(false)
 expect(s.scout).toEqual({tile:CAPITAL,moves:2})
 const n=moveUnit(s,unit,'27,25')
 expect(n.scout).toEqual({tile:'27,25',moves:0})
 expect(destinations(n,unit).has('24,25')).toBe(false)
})
it('moves directly over multiple hexes with the displayed cost and respects obstacles',()=>{
 const s=reserveStart(42)
 s.realm.armies.push({tile:CAPITAL,id:1,spent:0,count:20,leader:false,heavy:true})
 expect(destinations(s,1).get('27,25')).toBe('2 moves')
 const n=moveUnit(s,1,'27,25')
 expect(n.realm.armies[0]).toMatchObject({tile:'27,25',spent:2})
 expect(n.explored).toEqual(moveUnit(moveUnit(s,1,'26,25'),1,'27,25').explored)
 s.realm.villages['26,25']={name:'Gate',status:'Neutral',defense:20}
 expect(destinations(s,1).get('26,25')).toBe('Encounter')
 expect(moveUnit(s,1,'27,25')).toBe(s)
})
it('scales daily AP and saves fractional progress for huge companies',()=>{
 for(const [count,period] of [[101,2],[151,3]]){
   let s=reserveStart(42)
   s.troops=count;s.realm.gold=2000;s.stock.supplies=2000;s.stock.materials=2000
   const a={tile:CAPITAL,id:1,spent:0,count,leader:false,heavy:false}
   s.realm.armies.push(a)
   expect([20,21,41,61].map(count=>speed(s,{...a,count}))).toEqual([4,3,2,1])
   for(let i=0;i<period;i++){
     expect(destinations(s,1).size).toBe(0)
     s=deserialize(serialize(endTurn(s)))
   }
   expect(destinations(s,1).get('26,25')).toBe('1 move')
   const moved=moveUnit(s,1,'26,25')
   expect(destinations(endTurn(moved),1).size).toBe(0)
   for(let i=0;i<period;i++)s=endTurn(s)
   expect(speed(s,s.realm.armies[0])).toBe(2)
   expect(destinations(s,1).get('27,25')).toBe('2 moves')
 }
})


function scoutState(tile:string){
 const s=initialState(42)
 s.campaign.forces.push({tile,owner:'19,20',count:1,kind:'Scout',id:s.campaign.serial++,goal:CAPITAL})
 return s
}
it('previews a scout intercept, spends movement plus one attack and prevents a report on victory',()=>{
 const s=scoutState('27,25')
 expect(destinations(s,1).get('27,25')).toBe('Encounter')
 expect(s.realm.armies[0].spent).toBe(0)
 const battle=interceptScout(s,1,'27,25')
 expect(battle.realm.armies[0]).toMatchObject({tile:'26,25',spent:2})
 expect(battle.battle!.squads.filter(u=>u.enemy)).toMatchObject([{nickname:'Scout',crew:1,hp:10}])
 battle.battle!.squads=battle.battle!.squads.filter(u=>!u.enemy)
 const after=endTurn(resolveBattle(battle))
 expect(after.campaign.forces.some(f=>f.id===1)).toBe(false)
 expect(after.campaign.rivals[0].located).toBe(false)
 expect(endTurn(s).campaign.rivals[0].located).toBe(true)
})
it('requires a visible scout and enough movement for the whole intercept',()=>{
 const s=scoutState('27,25')
 s.realm.armies[0].spent=3
 expect(destinations(s,1).has('27,25')).toBe(false)
 expect(interceptScout(s,1,'27,25')).toBe(s)
 const hidden=scoutState('29,24')
 hidden.realm.armies[0].tile='27,25'
 expect(scoutApproach(hidden,hidden.realm.armies[0],'29,24')).toBeUndefined()
 expect(interceptScout(hidden,1,'29,24')).toBe(hidden)
 hidden.explored.push('29,24')
 expect(scoutApproach(hidden,hidden.realm.armies[0],'29,24')).toBeDefined()
 expect(interceptScout(hidden,1,'29,24').battle?.target).toBe('29,24')
 const adjacent=scoutState('26,25')
 adjacent.realm.armies[0].spent=3
 const retreat=resolveBattle(interceptScout(adjacent,1,'26,25'),'Retreat')
 expect(retreat.realm.armies[0]).toMatchObject({spent:4,tile:CAPITAL})
 expect(retreat.campaign.forces[0].count).toBe(1)
})

it('converts old five-person scouts to one individual and persists wounds on retreat',()=>{
 const old=scoutState('26,25')
 old.campaign.forces[0].count=5
 const s=deserialize(serialize(old))
 expect(s.campaign.forces[0].count).toBe(1)
 const battle=interceptScout(s,1,'26,25')
 battle.battle!.squads.find(u=>u.enemy)!.hp=6
 const saved=deserialize(serialize(resolveBattle(battle,'Retreat')))
 const retry=interceptScout(saved,1,'26,25')
 expect(retry.battle!.squads.filter(u=>u.enemy)).toMatchObject([{nickname:'Scout',crew:1,hp:6}])
})

it('keeps live reports on explored ground after the Pioneer leaves and loses contact beyond it',()=>{
 const s=deserialize(serialize(moveUnit(endTurn(moveUnit(initialState(42),0,'27,25')),0,CAPITAL)))
 const scout={tile:'29,25',owner:'19,20',count:1,kind:'Scout' as const,id:s.campaign.serial++,goal:CAPITAL}
 s.campaign.forces.push(scout)
 expect(visibleForce(s,'29,25')).toBe(scout)
 expect(fieldReports(s).find(f=>f.id===scout.id)?.contact).toBe('29,25')
 scout.tile='0,0'
 expect(visibleForce(s,'29,25')).toBeUndefined()
 expect(visibleForce(s,'0,0')).toBeUndefined()
 expect(fieldReports(s).find(f=>f.id===scout.id)?.contact).toBeUndefined()
})
