import {reserveStart} from './reserves'
import {it,expect} from 'vitest'
import {assessment,changePolicy,initialTax} from '../src/tax'
import {initialState,endTurn,serialize,deserialize,district,income} from '../src/game'
import {ledger,goldRate} from '../src/realm'
import {newTown} from '../src/townCity'
import {reinforce} from '../src/localRecruits'

it('accounts for opening company wages, carries fractions and defaults older saves to Standard',()=>{
 const s=initialState(42)
 expect(goldRate(s)).toBe(4)
 const raw=JSON.parse(serialize(s))
 delete raw.tax
 expect(deserialize(JSON.stringify(raw)).tax).toEqual(initialTax())
 const n=deserialize(serialize(endTurn(s)))
 expect(n.tax.carry).toBe(60)
 expect(assessment(n).gold).toBe(4)
 expect(n.realm.gold).toBe(s.realm.gold+ledger(s).net)
})
it('enforces five full turns across reloads',()=>{
 let s=changePolicy(initialState(42),3)
 for(let i=0;i<5;i++){
   expect(changePolicy(s,0)).toBe(s)
   s=deserialize(serialize(endTurn(s)))
 }
 expect(changePolicy(s,0).tax.index).toBe(0)
})
it('applies all four rates to both settlements and keeps food independent',()=>{
 const s=initialState(42),v=Object.values(s.realm.villages)[0]
 v.status='Claimed';v.level=1;v.city=newTown();v.city.active=0
 s.civilians=240;s.city.active=0
 const food=income(s).supplies,base=district(s).production
 for(const [i,growth,production] of [[0,1.25,1.1],[1,1,1],[2,.65,.9],[3,.25,.75]]){
   const n=changePolicy(s,i),next=endTurn(n)
   expect(assessment(n).gold).toBe((i+1)*3)
   expect(next.city.growth).toBe(Math.round((food-Math.round(food/3))*growth))
   expect(next.city.progress[0]).toBe(Math.round(base*production))
   const town=Object.values(next.realm.villages)[0].city!
   expect(town.growth).toBe(Math.round(8*growth))
   expect(town.progress[0]).toBe(Math.round(5*production))
 }
})
it('deducts local recruits from the township and rejects overdrafts',()=>{
 const s=reserveStart(42),[id,v]=Object.entries(s.realm.villages)[0]
 v.status='Claimed';v.level=1;v.city=newTown();v.city.population=3
 s.realm.armies.push({id:1,tile:id,count:5,spent:0,heavy:false,leader:false})
 expect(reinforce(s,id,1,4)).toBe(s)
 const n=reinforce(s,id,1,3)
 expect(assessment(n).population).toBe(assessment(s).population-3)
 expect(n.civilians).toBe(s.civilians)
})
