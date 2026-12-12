import {it,expect} from 'vitest'
import {initialState, district, built, income, endTurn, serialize, deserialize, influence, tileById} from '../src/game'
it('works different tiles by priority and grows another crew',()=>{
 const s=initialState(42),base=district(s)
 s.city.focus=1
 expect(district(s).production).toBeGreaterThan(base.production)
 s.city.focus=2
 expect(district(s).knowledge).toBeGreaterThan(base.knowledge)
 s.city.focus=0
 expect(district(endTurn(endTurn(endTurn(endTurn(s))))).workers).toBe(3)
})
it('retains paused production and extends borders after surveying',()=>{
 let s=initialState(42)
 s.city.active=0
 s=endTurn(s)
 const saved=s.city.progress[0]
 s.city.active=3
 expect(influence(s,tileById('27,25',s)!)).toBe(false)
 for(let i=0;i<10&&!built(s,3);i++)s=endTurn(s)
 expect(influence(s,tileById('27,25',s)!)).toBe(true)
 expect(s.city.progress[0]).toBe(saved)
 expect(s.city.active).toBe(-1)
 expect(deserialize(serialize(s))).toEqual(s)
})
it('upgrades old campaigns and pays workshop bonuses only after completion',()=>{
 const old=JSON.parse(serialize(initialState(9)));delete old.city
 let s=deserialize(JSON.stringify(old))
 const before=income(s).materials
 s.city.active=1
 for(let i=0;i<8&&!built(s,1);i++)s=endTurn(s)
 expect(income(s).materials).toBe(before+10)
})
