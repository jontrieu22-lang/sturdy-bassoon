import {reserveStart} from './reserves'
import {it,expect} from 'vitest'
import {initialState,deserialize,serialize,visibleTiles,endTurn} from '../src/game'
import {march,study,reserve,goldRate} from '../src/realm'
it('upgrades previous campaigns and starts discoveries for free',()=>{
 const old=JSON.parse(serialize(initialState(12)));delete old.realm;old.stock.data=90
 const s=deserialize(JSON.stringify(old)),n=study(s,0)
 expect(n.realm.gold).toBe(100);expect(n.stock.data).toBe(90)
 expect(n.research.completed).not.toContain('agriculture')
 let done=n;while(done.research.active)done=endTurn(done)
 expect(done.research.completed).toContain('agriculture')
})
it('captures a rival once and accounts for casualties',()=>{
 const s=reserveStart(7);s.troops=80
 const a={id:1,count:70,spent:0,heavy:false,leader:false,tile:'20,20'}
 s.realm.armies.push(a);s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const n=march(s,a,'19,20');if(typeof n==='string')throw Error(n)
 expect(n.realm.cities).toEqual(['19,20']);expect(reserve(n)).toBe(10)
 expect(n.troops).toBe(70);expect(goldRate(n)).toBeGreaterThan(goldRate(s))
 expect(deserialize(serialize(n))).toEqual(n)
})
