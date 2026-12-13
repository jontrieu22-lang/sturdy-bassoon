import {reserveStart} from './reserves'
import {learn} from './researchFixtures'
import {it,expect} from 'vitest'
import {assemble,quote,canRecruit,kinds} from '../src/assembly'
import {CAPITAL,serialize,deserialize} from '../src/game'
import {beginBattle,exercise,resolveBattle} from '../src/battle'
import {companyUnits} from '../src/roster'
import {reserve,splitCompany} from '../src/realm'
import {markers} from '../src/markers'
import {initialState,tileById} from '../src/game'

it('buys the quoted company at home and deploys the chosen roles after loading',()=>{
 const s=learn(reserveStart(42),'cavalry','artillery'),order={line:1,rider:3,battery:0}
 expect(quote(s,order).cost).toBe(90)
 const n=deserialize(serialize(assemble(s,order)))
 expect(n.realm.gold).toBe(30)
 expect(reserve(n)).toBe(0)
 expect(markers(n,tileById(CAPITAL,n)!).troops).toBe(20)
 const demo=exercise(s)
 n.realm.armies[0].tile=demo.realm.armies[0].tile
 n.explored=demo.explored
 const next=beginBattle(n,demo.battle!.target,1)
 const ours=next.battle!.squads.filter(u=>!u.enemy)
 expect(ours.map(u=>u.role)).toEqual(['line','rider','rider','rider'])
 ours[1].hp-=2
 const after=resolveBattle(next,'Retreat')
 expect(after.realm.armies[0].roster?.length).toBe(20)
 after.realm.armies[0].spent=0
 const again=beginBattle(deserialize(serialize(after)),demo.battle!.target,1)
 expect(again.battle!.squads.filter(u=>!u.enemy).map(u=>u.hp)).toEqual([10,10,12,12])
})
it('only converts missing reserves and blocks invalid purchases',()=>{
 const s=learn(reserveStart(42),'cavalry','artillery'),order={line:5,rider:0,battery:0}
 const n=assemble(s,order)
 expect(n.civilians).toBe(s.civilians-5)
 expect(n.troops).toBe(25)
 expect(assemble(n,order)).toBe(n)
 for(const line of [0,-1,1.5,10])expect(assemble(s,{...order,line})).toBe(s)
 s.civilians=4
 expect(assemble(s,order)).toBe(s)
})
it('quotes and charges materials for mixed mechanized squads only',()=>{
 const s=learn(reserveStart(42),'cavalry','artillery'),order={line:1,rider:2,battery:1}
 s.stock.materials=109
 expect(quote(s,order)).toMatchObject({materials:110,cost:100})
 expect(assemble(s,order)).toBe(s)
 s.stock.materials=110
 const n=assemble(s,order)
 expect(n.stock.materials).toBe(0)
 expect(n.realm.gold).toBe(20)
 expect(assemble(n,{line:1,rider:0,battery:0}).realm.gold).toBe(5)
})

it('offers only unlocked squads in the assembler',()=>{
 const s=reserveStart(42)
 const options=()=>kinds.filter(k=>canRecruit(s,k))
 expect(options()).toEqual(['line','sapper'])
 learn(s,'cavalry')
 expect(options()).toEqual(['line','rider','sapper'])
 learn(s,'artillery')
 expect(options()).toEqual(kinds)
})

it('keeps units intact when splitting a mixed company',()=>{
 const s=learn(initialState(42),'militia')
 s.realm.armies[0].wounds=[...Array(10).fill(0),...Array(5).fill(3)]
 s.realm.armies[0].honors=[...Array(10).fill(null),...Array(5).fill({nickname:'Masons',specialty:'Sentinel'})]
 s.realm.armies[0].experience=[...Array(10).fill(0),...Array(5).fill(100)]
 const n=splitCompany(s,1)
 expect(n.realm.armies.map(a=>companyUnits(a).length)).toEqual([2,1])
 expect(companyUnits(n.realm.armies[1])[0]).toMatchObject({kind:'sapper',hp:13,xp:100,nickname:'Masons',specialty:'Sentinel'})
 expect(splitCompany(n,2)).toBe(n)
})
