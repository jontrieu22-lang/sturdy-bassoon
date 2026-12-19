import {learn} from './researchFixtures'
import {expect,it} from 'vitest'
import {changeConstruction,develop,settlement} from '../src/construction'
import {advanceConstruction,buildQueue,deckCost,ringStart,upperPlot,centerPlot} from '../src/development'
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
 const short={...s,stock:{...s.stock,materials:deckCost.materials-1}}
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
it('reserves the center for one industry and repeats street plans around it',()=>{
 const {s}=full(),deck=civicPlans.length,start=ringStart(deck)
 let n=develop(s,CAPITAL,deck,'build')
 for(let i=0;i<12&&!settlement(n,CAPITAL).raised;i++)n=reload(endTurn(n,'auto'))
 expect(settlement(n,CAPITAL).plots).toHaveLength(15)
 const data=income(n).data,gold=goldRate(n),materials=n.stock.materials
 expect(develop(n,CAPITAL,deck+3,'build',0)).toBe(n)
 expect(develop(n,CAPITAL,start,'build',centerPlot)).toBe(n)
 n=develop(n,CAPITAL,deck+3,'build',centerPlot)
 expect(develop(n,CAPITAL,deck+4,'build',centerPlot)).toBe(n)
 expect(develop(n,CAPITAL,deck+4,'build',upperPlot(0))).toBe(n)
 n=reload(develop(n,CAPITAL,start+2,'build',upperPlot(6)))
 const pair=reload(develop(n,CAPITAL,start+2,'build',upperPlot(0)))
 expect(pair.stock.materials).toBe(materials-280)
 advanceConstruction(pair.city,cityPlans,250)
 expect(income(reload(pair)).data).toBe(data+34)
 expect(n.stock.materials).toBe(materials-140)
 expect(changeConstruction(n,CAPITAL,start+2,'cancel').stock.materials).toBe(materials)
 advanceConstruction(n.city,cityPlans,200)
 n=reload(n)
 expect(income(n).data).toBe(data+22)
 expect(goldRate(n)).toBe(gold)
 expect(settlement(n,CAPITAL).layout).toEqual([0,1,2,3,4,5,6,10,-1,-1,-1,-1,-1,-1,start+2])
 n=develop(n,CAPITAL,deck+3,'upgrade')
 advanceConstruction(n.city,cityPlans,36)
 expect(income(reload(n)).data).toBe(data+32)
 n.city.development.lots[deck+3].plot=upperPlot(1)
 expect(()=>reload(n)).toThrow()
})
it('preserves legacy center, queue, levels and staff on the new floor',()=>{
 const {s}=full(),deck=civicPlans.length,start=ringStart(deck)
 s.city.progress.push(48,36,23,44,0)
 s.city.development={staff:[8],lots:{8:{plot:7,level:2},9:{plot:9,level:0},10:{plot:8,level:1}}}
 s.city.active=9
 const n=reload(s)
 expect(n.city.development.lots[10].plot).toBe(centerPlot)
 expect(n.city.development.lots[start]).toEqual({plot:upperPlot(0),level:2})
 expect(n.city.development.staff).toEqual([start])
 expect(n.city.active).toBe(start+1)
 expect(n.city.progress[start+1]).toBe(Math.floor(civicPlans[1][1]/2))
 expect(reload(n).city).toEqual(n.city)
})
it('builds independently in a township, pauses under occupation and activates a second staffed workshop',()=>{
 const {s,id}=full(),deck=townBuildings.length
 let n=develop(s,id,deck,'build')
 const town=n.realm.villages[id]
 town.status='Occupied'
 expect(develop(n,id,1,'upgrade')).toBe(n)
 expect(endTurn(n,'auto').realm.villages[id].city).toEqual(town.city)
 town.status='Claimed'
 for(let i=0;i<16&&!settlement(n,id).raised;i++)n=reload(endTurn(n,'auto'))
 expect(settlement(n,id).raised).toBe(true)
 expect(settlement(n,CAPITAL).raised).toBe(false)
 const before=localEconomy(n,n.realm.villages[id]).materials
 expect(settlement(n,id).plots).toHaveLength(9)
 n=develop(n,id,ringStart(deck)+1,'build',upperPlot(2))
 for(let i=0;i<10&&n.realm.villages[id].city!.active>=0;i++)n=reload(endTurn(n,'auto'))
 expect(localEconomy(n,n.realm.villages[id]).materials).toBe(before+8)
 n=reload(develop(n,id,ringStart(deck)+1,'assign'))
 expect(localEconomy(n,n.realm.villages[id]).materials).toBe(before+24)
})

it('Commerce upgrades duplicate posts and queued work without consuming another plot',()=>{
 let s=initialState(42)
 const base=goldRate(s)
 s=develop(s,CAPITAL,5,'build',0)
 s=develop(s,CAPITAL,5,'build',2)
 s=develop(s,CAPITAL,5,'build',4)
 advanceConstruction(s.city,cityPlans,45)
 expect(goldRate(s)).toBe(base+10)
 const previous=structuredClone(s.city)
 learn(s,'commerce')
 s=reload(s)
 expect(s.city).toEqual(previous)
 expect(goldRate(s)).toBe(base+20)
 const {plans}=settlement(s,CAPITAL)
 expect(plans[5][0]).toBe('Exchange')
 expect(advanceConstruction(s.city,plans,15)[0].name).toBe('Exchange')
 expect(goldRate(s)).toBe(base+30)
 expect(develop(s,CAPITAL,4,'build',5)).toBe(s)
 const staffed=develop(s,CAPITAL,5,'assign')
 expect(goldRate(staffed)).toBe(base+34)
})
it('keeps both legacy trade plots and upgrades future upper-floor posts',()=>{
 const {s}=full(),deck=civicPlans.length
 const base=goldRate(s)
 let n=develop(s,CAPITAL,deck,'build')
 advanceConstruction(n.city,cityPlans,deckCost.production)
 n=develop(n,CAPITAL,ringStart(deck)+5,'build',upperPlot(0))
 advanceConstruction(n.city,settlement(n,CAPITAL).plans,20)
 expect(goldRate(reload(n))).toBe(base+10)
})
