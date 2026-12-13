import {expect,it} from 'vitest'
import {changeConstruction,develop,settlement} from '../src/construction'
import {advanceConstruction,buildQueue,deckCost} from '../src/development'
import {CAPITAL,civicPlans,cityPlans,deserialize,endTurn,income,initialState,serialize,visibleTiles,type State} from '../src/game'
import {localEconomy,newTown,townBuildings} from '../src/townCity'
import {goldRate} from '../src/realm'

const reload=(s:State)=>deserialize(serialize(s))
function full(){
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 s.realm.gold=s.stock.materials=1500
 s.civilians=270
 s.city.progress=civicPlans.map(p=>p[1])
 Object.assign(s.realm.villages[id],{level:1,status:'Claimed',city:{...newTown(),population:120,progress:townBuildings.map(p=>p[1])}})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return {s:reload(s),id}
}
it('requires a full street, local residents and payment, then refunds only the cancelled project',()=>{
 const {s}=full(),deck=civicPlans.length
 const build=(n:State)=>develop(n,CAPITAL,deck,'build')
 s.city.progress[0]--
 expect(build(s)).toBe(s)
 s.city.progress[0]++
 s.civilians--
 expect(build(s)).toBe(s)
 s.civilians++
 const short={...s,stock:{...s.stock,materials:179}}
 expect(build(short)).toBe(short)
 const upgraded=develop(s,CAPITAL,1,'upgrade')
 const n=reload(build(upgraded))
 expect(build(n)).toBe(n)
 expect(n.realm.gold).toBe(upgraded.realm.gold-deckCost.gold)
 expect(n.stock.materials).toBe(upgraded.stock.materials-deckCost.materials)
 expect(buildQueue(n.city)).toEqual([1,deck])
 expect(develop(n,CAPITAL,deck+1,'build',7)).toBe(n)
 const first=changeConstruction(n,CAPITAL,deck,'first')
 advanceConstruction(first.city,cityPlans,20)
 const cancelled=reload(changeConstruction(reload(first),CAPITAL,deck,'cancel'))
 expect(cancelled.realm.gold).toBe(upgraded.realm.gold)
 expect(cancelled.stock).toEqual(upgraded.stock)
 expect(cancelled.city.progress).toEqual(upgraded.city.progress)
 expect(buildQueue(cancelled.city)).toEqual([1])
})
it('keeps both floors active, allows three different choices and preserves the layout on reload',()=>{
 const {s}=full(),deck=civicPlans.length
 let n=develop(s,CAPITAL,deck,'build')
 for(let i=0;i<12&&!settlement(n,CAPITAL).raised;i++)n=reload(endTurn(n,'auto'))
 expect(settlement(n,CAPITAL).plots).toHaveLength(10)
 const data=income(n).data,gold=goldRate(n)
 expect(develop(n,CAPITAL,deck+3,'build',0)).toBe(n)
 n=develop(n,CAPITAL,deck+3,'build',8)
 expect(develop(n,CAPITAL,deck+3,'build',7)).toBe(n)
 expect(develop(n,CAPITAL,deck+4,'build',8)).toBe(n)
 n=develop(develop(n,CAPITAL,deck+4,'build',9),CAPITAL,deck+1,'build',7)
 expect(develop(n,CAPITAL,deck+2,'build',7)).toBe(n)
 advanceConstruction(n.city,cityPlans,200)
 n=reload(n)
 expect(income(n).data).toBe(data+10)
 expect(goldRate(n)).toBe(gold+6)
 expect(settlement(n,CAPITAL).layout).toEqual([0,1,2,3,4,5,6,8,10,11])
 n=develop(n,CAPITAL,deck+3,'upgrade')
 advanceConstruction(n.city,cityPlans,36)
 expect(income(reload(n)).data).toBe(data+20)
 n.city.development.lots[deck+3].plot=2
 expect(()=>reload(n)).toThrow()
})
it('builds independently in a township, pauses under occupation and activates a staffed gantry',()=>{
 const {s,id}=full(),deck=townBuildings.length
 let n=develop(s,id,deck,'build')
 const town=n.realm.villages[id]
 town.status='Occupied'
 expect(develop(n,id,1,'upgrade')).toBe(n)
 expect(endTurn(n,'auto').realm.villages[id].city).toEqual(town.city)
 town.status='Claimed'
 for(let i=0;i<10&&!settlement(n,id).raised;i++)n=reload(endTurn(n,'auto'))
 expect(settlement(n,id).raised).toBe(true)
 expect(settlement(n,CAPITAL).raised).toBe(false)
 const before=localEconomy(n.realm.villages[id]).materials
 n=develop(n,id,deck+2,'build',7)
 for(let i=0;i<10&&n.realm.villages[id].city!.active>=0;i++)n=reload(endTurn(n,'auto'))
 expect(localEconomy(n.realm.villages[id]).materials).toBe(before+12)
 n=reload(develop(n,id,deck+2,'assign'))
 expect(localEconomy(n.realm.villages[id]).materials).toBe(before+29)
})
