import {it,expect} from 'vitest'
import {initialState,world,landscape,harvest,income,cultivate,district,serialize,deserialize,influence} from '../src/game'
import {markers} from '../src/markers'
it('supports orchards and livestock and saves the choice',()=>{
 const s=initialState(42)
 const forest=world(s).find(t=>landscape(t)==='Forest'&&influence(s,t))!
 const plains=world(s).find(t=>landscape(t)==='Plains'&&s.explored.includes(t.id)&&!influence(s,t))!
 expect(markers(s,forest).base).toBe('')
 expect(cultivate(s,plains.id,'graze')).toBe(s)
 expect(harvest(plains,'graze').food).toBeGreaterThan(harvest(plains,'farm').food)
 const orchard=cultivate(s,forest.id,'farm'),herd=cultivate(s,forest.id,'graze')
 expect(income(orchard).supplies-income(herd).supplies).toBe(12)
 expect(district(herd).production-district(orchard).production).toBe(2)
 expect(deserialize(serialize(orchard))).toEqual(orchard)
})
