import {enqueuePioneer} from '../src/assembly'
import {expect,it} from 'vitest'
import {changeConstruction,develop,settlement} from '../src/construction'
import {buildQueue,advanceConstruction,levelAt,workOrder} from '../src/development'
import {CAPITAL,civicPlans,visibleTiles,deserialize,district,endTurn,income,initialState,serialize,startBuilding,type State} from '../src/game'
import {goldRate} from '../src/realm'
import {newTown,localEconomy} from '../src/townCity'
import {capacityAt} from '../src/mobilization'

const reload=(s:State)=>deserialize(serialize(s))
function finish(s:State){
 for(let i=0;i<20&&s.city.active>=0;i++)s=endTurn(s,'auto')
 expect(s.city.active).toBe(-1)
 return s
}
function rich(){
 const s=initialState(42)
 s.stock.materials=s.realm.gold=2000
 return s
}
it('allows repeated plans on open plots and rejects collisions and locked plans',()=>{
 const s=develop(rich(),CAPITAL,1,'build',6)
 expect(develop(s,CAPITAL,0,'build',6)).toBe(s)
 expect(buildQueue(develop(s,CAPITAL,1,'build',2).city)).toHaveLength(2)
 expect(develop(s,CAPITAL,2,'build',0)).toBe(s)
 expect(develop(s,CAPITAL,0,'build',9)).toBe(s)
 const n=reload(startBuilding(s,0))
 expect(settlement(n,CAPITAL).layout).toEqual([0,-1,-1,-1,-1,-1,1])
 expect(develop(n,CAPITAL,1,'build',6)).toBe(n)
 const done=finish(develop(n,CAPITAL,1,'build',6))
 expect(levelAt(done.city,civicPlans,1)).toBe(1)
 expect(develop(done,CAPITAL,2,'build',1).city.active).toBe(2)
})
it('keeps progress and charges for each upgrade once, even through a switch and reload',()=>{
 const s=finish(startBuilding(rich(),1,2))
 const started=develop(s,CAPITAL,1,'upgrade')
 expect(started.realm.gold).toBe(s.realm.gold-35)
 expect(started.stock.materials).toBe(s.stock.materials-100)
 const paused=reload(startBuilding(endTurn(started),0,0))
 const work=workOrder(paused.city,civicPlans,1)
 expect(work.done).toBeGreaterThan(0)
 expect(work.total).toBe(36)
 const resumed=develop(paused,CAPITAL,1,'upgrade')
 expect(resumed.stock).toEqual(paused.stock)
 expect(resumed.realm.gold).toBe(paused.realm.gold)
 const upgraded=finish(resumed)
 expect(levelAt(upgraded.city,civicPlans,1)).toBe(2)
 expect(income(upgraded).materials).toBe(income(s).materials+12)
 const max=reload(finish(develop(upgraded,CAPITAL,1,'upgrade')))
 expect(levelAt(max.city,civicPlans,1)).toBe(3)
 expect(develop(max,CAPITAL,1,'upgrade')).toBe(max)
})
it('moves crews off farmland, grants the district bonus and respects population and slots',()=>{
 const s=finish(startBuilding(rich(),1,2))
 const n=develop(s,CAPITAL,1,'assign')
 expect(district(n).worked.length).toBe(district(s).worked.length-1)
 expect(income(n).materials-income(s).materials).toBe(16)
 expect(develop(n,CAPITAL,1,'assign')).toBe(n)
 expect(income(develop(n,CAPITAL,1,'release'))).toEqual(income(s))
 n.civilians=89
 expect(district(n).extra.materials).toBe(0)
 expect(develop(n,CAPITAL,1,'assign')).toBe(n)
})
it('restores older buildings to unique plots and applies trade and training bonuses',()=>{
 const old=JSON.parse(serialize(rich()))
 delete old.city.development
 old.city.progress=civicPlans.map(([,total])=>total)
 const s=deserialize(JSON.stringify(old))
 expect(settlement(s,CAPITAL).layout).toEqual([0,1,2,3,4,5,6])
 const n=develop(s,CAPITAL,4,'assign')
 expect(goldRate(n)).toBe(goldRate(s)+4)
 const b=reload(develop(n,CAPITAL,6,'assign'))
 expect(capacityAt(b,CAPITAL).points).toBe(capacityAt(s,CAPITAL).points+1)
})
it('maintains distinct town layouts and pauses local development during occupation',()=>{
 const s=rich(),id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id]
 expect(develop(s,id,1,'build',2)).toBe(s)
 Object.assign(v,{level:1,status:'Claimed',city:newTown()})
 expect(develop(s,id,1,'build',1)).toBe(s)
 let n=develop(develop(s,CAPITAL,0,'build',2),id,1,'build',2)
 expect(settlement(n,id).layout).toEqual([-1,1,-1,-1])
 expect(settlement(n,CAPITAL).layout[2]).toBe(0)
 for(let i=0;i<7;i++)n=endTurn(n,'auto')
 const local=develop(n,id,1,'assign')
 expect(localEconomy(local,local.realm.villages[id]).materials-localEconomy(n,n.realm.villages[id]).materials).toBe(16)
 const upgrade=develop(local,id,1,'upgrade'),town=upgrade.realm.villages[id]
 town.status='Occupied'
 expect(develop(upgrade,id,1,'release')).toBe(upgrade)
 expect(endTurn(upgrade).realm.villages[id].city).toEqual(town.city)
})
it('blocks invalid saved placements and upgrades',()=>{
 const n=startBuilding(startBuilding(rich(),1,0),0,2)
 const lot=n.city.development.lots[0]
 lot.plot=0
 expect(()=>reload(n)).toThrow()
 lot.plot=2;lot.level=2
 expect(()=>reload(n)).toThrow()
 lot.level=0;n.city.development.staff.push(0)
 expect(()=>reload(n)).toThrow()
})

it('uses local civilians for construction even when no new crew is available',()=>{
 const s=rich(),id=Object.keys(s.realm.villages)[0],v=s.realm.villages[id]
 Object.assign(v,{level:1,status:'Claimed',city:newTown()})
 s.civilians=119
 const before=district(s),local=localEconomy(s,v)
 s.civilians++
 expect(district(s).workers).toBe(before.workers)
 expect(district(s).production).toBe(before.production+1)
 expect(localEconomy(s,v).production).toBe(local.production)
 v.city!.population+=60
 expect(localEconomy(s,v).production).toBe(local.production+2)
})
it('uses surplus work on the next order in each settlement while training continues',()=>{
 let s=rich()
 const id=Object.keys(s.realm.villages)[0]
 Object.assign(s.realm.villages[id],{level:1,status:'Claimed',city:newTown()})
 s=startBuilding(startBuilding(startBuilding(s,0),1),5)
 s=develop(develop(s,id,1,'build',0),id,2,'build',5)
 s.explored=[...visibleTiles(s)]
 s=enqueuePioneer(s)
 s.city.progress[0]=17
 s.realm.villages[id].city!.progress[1]=31
 const output=district(s).production
 const n=endTurn(reload(s))
 expect(n.city.progress.slice(0,2)).toEqual([18,output-1])
 expect(buildQueue(n.city)).toEqual([1,5])
 expect(n.realm.villages[id].city?.progress).toEqual([0,32,4,0])
 expect(n.extraPioneers).toHaveLength(1)
 const completed=advanceConstruction(n.city,civicPlans,100)
 expect(completed.map(row=>row.name)).toEqual(['Workshop','Trading Post'])
 expect(buildQueue(n.city)).toEqual([])
})
it('reorders paid builds and upgrades, preserves progress and refunds only once',()=>{
 const s=finish(startBuilding(rich(),1,2))
 const a=develop(s,CAPITAL,1,'upgrade')
 const b=reload(startBuilding(endTurn(a),2,0))
 const done=workOrder(b.city,civicPlans,1).done
 expect(done).toBeGreaterThan(0)
 expect(buildQueue(b.city)).toEqual([1,2])
 expect(startBuilding(b,2)).toBe(b)
 const c=reload(changeConstruction(b,CAPITAL,2,'first'))
 expect(buildQueue(c.city)).toEqual([2,1])
 expect(workOrder(c.city,civicPlans,1).done).toBe(done)
 const d=changeConstruction(c,CAPITAL,2,'cancel')
 expect(d.stock.materials).toBe(c.stock.materials+140)
 expect(d.city.active).toBe(1)
 expect(changeConstruction(d,CAPITAL,2,'cancel')).toBe(d)
 expect(settlement(d,CAPITAL).layout[0]).toBe(-1)
 const e=reload(changeConstruction(d,CAPITAL,1,'cancel'))
 expect(e.stock.materials).toBe(d.stock.materials+100)
 expect(e.realm.gold).toBe(d.realm.gold+35)
 expect(e.city.development.lots[1].level).toBe(1)
 expect(e.city.development.lots[1].work).toBeUndefined()
 c.city.development.queue=[2]
 expect(()=>reload(c)).toThrow()
})
