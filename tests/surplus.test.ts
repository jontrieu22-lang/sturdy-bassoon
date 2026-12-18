import {it,expect} from 'vitest'
import {initialState,endTurn,deserialize,serialize,income} from '../src/game'
import {startDiscovery,technologies} from '../src/research'
import {sellFood,tradeCaravan} from '../src/expeditions'

it('banks idle turns, spends only the target and advances the next choice',()=>{
 let s=initialState(42)
 let points=0
 for(let i=0;i<4;i++){points+=income(s).data;s=endTurn(s)}
 s=deserialize(serialize(s))
 expect(s.research.bank).toBe(points)
 const done=startDiscovery(s,'agriculture')
 expect(done.research.completed).toContain('agriculture')
 expect(done.research.bank).toBe(points-40)
 expect(done.stock.data).toBe(s.stock.data)
 const next=startDiscovery(done,done.research.offers[0])
 expect(next.research.active?.progress).toBe(points-40)
 expect(next.research.bank).toBe(0)
})
it('sells stored food in whole lots and enforces one shared sale',()=>{
 const s=initialState(42)
 for(const amount of [-40,21,4000])expect(sellFood(s,amount)).toBe(s)
 const n=deserialize(serialize(sellFood(s,120)))
 expect(n.stock.supplies).toBe(s.stock.supplies-120)
 expect(n.realm.gold).toBe(s.realm.gold+24)
 n.campaign.caravan=2
 expect(tradeCaravan(n)).toBe(n)
 expect(sellFood(n,40)).toBe(n)
 expect(tradeCaravan(endTurn(n)).campaign.traded).toBe(2)
})
it('refunds obsolete projects and carries partial research into the bank',()=>{
 const s=JSON.parse(serialize(initialState(42)))
 s.generators=1
 s.jobs.push({id:s.nextId++,kind:'generator',remaining:1,total:2,cost:{materials:144,supplies:30,data:0}})
 s.research.offers[1]='electricity'
 s.research.active={id:'electricity',total:105,progress:19,cost:{data:0,gold:0,materials:0,supplies:0}}
 const n=deserialize(JSON.stringify(s))
 expect(n.stock.materials).toBe(s.stock.materials+144)
 expect(n.stock.supplies).toBe(s.stock.supplies+30)
 expect(n.research.bank).toBe(19)
 expect(n.research.offers).toHaveLength(3)
 expect(technologies.some(t=>t.id==='electricity'||t.requires.includes('electricity'))).toBe(false)
 expect(deserialize(serialize(n))).toEqual(n)
})
