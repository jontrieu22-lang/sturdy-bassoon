import {reserveStart} from './reserves'
import {learn} from './researchFixtures'
import {it,expect} from 'vitest'
import {assemble,quote,canRecruit,kinds} from '../src/assembly'
import {CAPITAL,serialize,deserialize} from '../src/game'
import {beginBattle,exercise,resolveBattle} from '../src/battle'
import {reserve} from '../src/realm'
import {markers} from '../src/markers'
import {tileById} from '../src/game'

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
 expect(resolveBattle(next,'Retreat').realm.armies[0].roster?.length).toBe(18)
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
