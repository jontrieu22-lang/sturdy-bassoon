import {expect,it} from 'vitest'
import {squadPrice} from '../src/assembly'
import {changeConstruction,develop,settlement} from '../src/construction'
import {advanceConstruction,deckCost,buildQueue,levelAt,ringStart,upperPlot} from '../src/development'
import {CAPITAL,civicPlans,cityPlans,deserialize,district,income,initialState,serialize,surveyRadius,visibleTiles,type State} from '../src/game'
import {capacityAt} from '../src/mobilization'
import {localEconomy,localPlans,newTown} from '../src/townCity'

const reload=(s:State)=>deserialize(serialize(s))
function city(){
 const s=initialState(42)
 s.stock.materials=s.realm.gold=5000
 s.civilians=270
 return s
}
it('keeps separate work, unlocks, staffing and upgrades when the second Workshop finishes first',()=>{
 const start=city()
 let s=develop(start,CAPITAL,1,'build',0)
 advanceConstruction(s.city,cityPlans,5)
 s=develop(s,CAPITAL,1,'build',2)
 const copy=settlement(s,CAPITAL).layout[2]
 s=reload(changeConstruction(s,CAPITAL,copy,'first'))
 advanceConstruction(s.city,cityPlans,20)
 expect(s.city.progress[1]).toBe(5)
 expect(district(s).production).toBe(district(start).production+4)
 expect(income(s).materials).toBe(income(start).materials+10)
 expect(buildQueue(develop(s,CAPITAL,2,'build',4).city)).toEqual([1,2])
 advanceConstruction(s.city,cityPlans,15)
 expect(income(s).materials).toBe(income(start).materials+20)
 s=develop(s,CAPITAL,copy,'assign')
 expect(income(s).materials).toBe(income(start).materials+36)
 s=reload(develop(s,CAPITAL,copy,'upgrade'))
 advanceConstruction(s.city,cityPlans,36)
 expect(levelAt(s.city,cityPlans,1)).toBe(1)
 expect(levelAt(s.city,cityPlans,copy)).toBe(2)
 expect(reload(s).city.development.staff).toEqual([copy])
 expect(income(s).materials).toBe(income(start).materials+48)
})
it('charges and refunds each Archive individually, including when the original is cancelled',()=>{
 const start=develop(city(),CAPITAL,1,'build',0)
 advanceConstruction(start.city,cityPlans,20)
 const first=develop(start,CAPITAL,2,'build',1)
 const s=reload(develop(first,CAPITAL,2,'build',2))
 const copy=settlement(s,CAPITAL).layout[2]
 expect(s.stock.materials).toBe(start.stock.materials-280)
 expect(changeConstruction(s,CAPITAL,copy,'cancel').stock).toEqual(first.stock)
 const only=reload(changeConstruction(s,CAPITAL,2,'cancel'))
 expect(only.stock).toEqual(first.stock)
 expect(changeConstruction(only,CAPITAL,2,'cancel')).toBe(only)
 advanceConstruction(only.city,cityPlans,56)
 expect(income(only).data).toBe(income(start).data+12)
 expect(develop(only,CAPITAL,2,'build',1).stock).toEqual(s.stock)
 only.city.development.lots[copy].copyOf=civicPlans.length
 expect(()=>reload(only)).toThrow()
})
it('can fill the street with one type and cancel and rebuild the deck without losing copies',()=>{
 const deck=civicPlans.length
 let s=city()
 for(let plot=0;plot<deck;plot++)s=develop(s,CAPITAL,1,'build',plot)
 advanceConstruction(s.city,cityPlans,140)
 expect(settlement(reload(s),CAPITAL).filled).toBe(deck)
 const cancel=reload(changeConstruction(develop(s,CAPITAL,deck,'build'),CAPITAL,deck,'cancel'))
 expect(cancel.city.progress).toEqual(s.city.progress)
 s=develop(cancel,CAPITAL,deck,'build')
 advanceConstruction(s.city,cityPlans,deckCost.production)
 expect(develop(s,CAPITAL,ringStart(deck)+3,'build',upperPlot(2))).toBe(s)
 const start=income(s).materials
 for(const plot of [2,4])s=develop(s,CAPITAL,ringStart(deck)+1,'build',upperPlot(plot))
 advanceConstruction(s.city,cityPlans,40)
 expect(income(reload(s)).materials).toBe(start+20)
})
it('stacks training from Barracks but caps discounts and survey range',()=>{
 let s=city()
 const before=capacityAt(s,CAPITAL).points
 for(const [plot,type] of [0,6,6,1,2,3,3].entries()){
   s=develop(s,CAPITAL,type,'build',plot)
   advanceConstruction(s.city,cityPlans,100)
 }
 expect(squadPrice(s,'line')).toBe(20)
 expect(capacityAt(s,CAPITAL).points).toBe(before+2)
 s=develop(s,CAPITAL,civicPlans.length,'build')
 advanceConstruction(s.city,cityPlans,deckCost.production)
 s=develop(s,CAPITAL,ringStart(civicPlans.length)+3,'build',upperPlot(0))
 advanceConstruction(s.city,cityPlans,72)
 expect(settlement(s,CAPITAL).layout[8]).toBeGreaterThan(0)
 expect(surveyRadius(reload(s))).toBe(3)
})
it('counts each local Workshop toward industrial training and town output',()=>{
 let s=city()
 const id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id]
 Object.assign(v,{level:2,status:'Claimed',city:newTown()})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const before=capacityAt(s,id).points
 s=reload(develop(develop(s,id,1,'build',0),id,1,'build',6))
 advanceConstruction(s.realm.villages[id].city!,localPlans,64)
 const economy=localEconomy(s,reload(s).realm.villages[id])
 expect(economy.materials).toBe(localEconomy(s,v).materials+16)
 expect(economy.production).toBe(localEconomy(s,v).production+6)
 expect(capacityAt(s,id).points).toBe(before+2)
})
