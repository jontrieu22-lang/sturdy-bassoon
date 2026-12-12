import {expect,it,vi} from 'vitest'
import {CAPITAL,initialState,tileById} from '../src/game'
import {destinations,moveUnit,tokenUnit} from '../src/movement'

it('separates companies on the same hex and enforces their movement budgets',()=>{
 const s=initialState(42)
 for(const id of [1,2])s.realm.armies.push({tile:CAPITAL,id,spent:0,count:10,leader:false,heavy:true})
 expect(tokenUnit(s,CAPITAL,false)).toBeUndefined()
 expect(tokenUnit(s,CAPITAL,true)).toBe(0)
 expect(destinations(s,2).size).toBe(6)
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
 expect(s.scout).toEqual({tile:CAPITAL,moves:4})
 const n=moveUnit(s,unit,'27,25')
 expect(n.scout).toEqual({tile:'27,25',moves:2})
 expect(destinations(n,unit).has('24,25')).toBe(false)
})
