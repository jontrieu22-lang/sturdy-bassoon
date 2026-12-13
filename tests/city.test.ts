import {it,expect} from 'vitest'
import {availableBuildings,civicPlans,startBuilding,initialState, district, built, income, endTurn, serialize, deserialize, influence, tileById} from '../src/game'
it('works different tiles by priority and grows another crew',()=>{
 const s=initialState(42),base=district(s)
 s.city.focus=1
 expect(district(s).production).toBeGreaterThan(base.production)
 s.city.focus=2
 expect(district(s).knowledge).toBeGreaterThan(base.knowledge)
 s.city.focus=0
 // Isolate growth from automatic casualty replacements after a raid.
 s.realm.armies=[]
 let n=s
 for(let i=0;i<18&&district(n).workers===2;i++)n=endTurn(n,'auto')
 expect(district(n).workers).toBe(3)
})
it('retains paused production and extends borders after surveying',()=>{
 let s=initialState(42)
 s.city.active=0
 s=endTurn(s)
 const saved=s.city.progress[0]
 s.city.active=3
 expect(influence(s,tileById('27,25',s)!)).toBe(false)
 for(let i=0;i<civicPlans[3][1]&&!built(s,3);i++)s=endTurn(s,'auto')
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
 for(let i=0;i<8&&!built(s,1);i++)s=endTurn(s,'auto')
 expect(income(s).materials).toBe(before+10)
})

it('offers one project per path and replaces each completed choice with its follow-up',()=>{
 let s=initialState(42)
 const names=()=>availableBuildings(s).map(i=>civicPlans[i][0])
 expect(names()).toEqual(['Granary','Workshop','Trading Post'])
 expect(startBuilding(s,3)).toBe(s)
 for(const i of [0,1,5,2,6,3,4]){
   expect(availableBuildings(s)).toContain(i)
   s=startBuilding(s,i)
   for(let t=0;t<10&&!built(s,i);t++)s=endTurn(s,'auto')
   expect(built(s,i)).toBe(true)
   expect(availableBuildings(s)).not.toContain(i)
   expect(availableBuildings(s).length).toBeLessThanOrEqual(3)
 }
 expect(names()).toEqual([])
 expect(s.scout.moves).toBe(3)
 expect(deserialize(serialize(s))).toEqual(s)
})
it('preserves old completions, partial work and spent movement when loading older saves',()=>{
 const old=JSON.parse(serialize(initialState(42)))
 delete old.city.planVersion
 old.city.progress=[12,7,0,15,0,18,0]
 old.city.active=3
 old.scout.moves=3
 const n=deserialize(JSON.stringify(old))
 expect(n.city.progress).toEqual([18,10,0,36,0,20,0])
 expect(n.scout.moves).toBe(1)
 expect(availableBuildings(n)).toContain(3)
 expect(startBuilding(startBuilding(n,1),3).city.active).toBe(3)
 expect(deserialize(serialize(n))).toEqual(n)
 old.city.progress[3]=30
 old.scout.moves=4
 old.city.active=-1
 expect(deserialize(JSON.stringify(old)).scout.moves).toBe(3)
})

it('charges materials once and migrates existing commissioned buildings',()=>{
 const s=initialState(42)
 s.city.progress[1]=20
 const n=startBuilding(s,2)
 expect(n.stock.materials).toBe(s.stock.materials-140)
 expect(startBuilding(startBuilding(n,0),2).stock).toEqual(n.stock)
 s.stock.materials=139
 expect(startBuilding(s,2)).toBe(s)
 const old=JSON.parse(serialize(s))
 old.city.planVersion=2;old.city.progress=[18,20,11,0,36,20,22]
 const loaded=deserialize(JSON.stringify(old))
 expect(loaded.city.progress[2]).toBe(28)
 expect(built(loaded,4)).toBe(true)
 expect(startBuilding(loaded,2).stock).toEqual(loaded.stock)
})
