import {it,expect} from 'vitest'
import {beginDefense,resolveBattle,unitsLeft,reserveChoices,swapReserve} from '../src/battle'
import {attackForecast} from '../src/autoAttack'
import {autoDefend,defenseAt} from '../src/campaign'
import {changeConstruction,develop,settlement} from '../src/construction'
import {advanceConstruction,deckCost,buildQueue,centerPlot,upperPlot,watchtower,watchtowers} from '../src/development'
import {CAPITAL,civicPlans,cityPlans,deserialize,endTurn,initialState,serialize,visibleTiles,type State} from '../src/game'
import {goldRate,ledger,reserve} from '../src/realm'
import {newTown,localPlans} from '../src/townCity'

const reload=(s:State)=>deserialize(serialize(s))
function start(){
 const s=initialState(42)
 s.realm.gold=s.stock.materials=2000
 s.realm.armies[0].tile='27,25'
 s.civilians=270
 const id=Object.keys(s.realm.villages)[0]
 Object.assign(s.realm.villages[id],{level:1,status:'Claimed',city:newTown()})
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return {s,id}
}
function attack(s:State,tile=CAPITAL,count=15){
 const id=s.campaign.serial++
 s.campaign.forces.push({id,tile:'26,25',goal:tile,owner:'',kind:'Automata',count})
 s.incoming=[{force:id,tile}]
 return s
}
it('reserves each regular plot, refunds a cancelled tower and charges upkeep only on completion',()=>{
 const {s,id}=start()
 const first=develop(s,CAPITAL,watchtower,'build',0)
 expect(develop(first,CAPITAL,watchtower,'build',0)).toBe(first)
 expect(develop(first,CAPITAL,watchtower,'build',upperPlot(2))).toBe(first)
 const queued=reload(develop(first,id,watchtower,'build',6))
 expect(queued.stock.materials).toBe(1800)
 expect(goldRate(queued)).toBe(goldRate(s))
 const town=queued.realm.villages[id].city!
 const cancelled=reload(changeConstruction(queued,id,town.active,'cancel'))
 expect(cancelled.stock).toEqual(first.stock)
 expect(buildQueue(cancelled.realm.villages[id].city!)).toEqual([])
 advanceConstruction(queued.city,cityPlans,39)
 expect(defenseAt(queued,CAPITAL).towerGuards).toBe(0)
 advanceConstruction(queued.city,cityPlans,1)
 advanceConstruction(town,localPlans,40)
 expect(goldRate(reload(queued))).toBe(goldRate(s)-4)
 expect(defenseAt(queued,id).towerGuards).toBe(2)
 expect(defenseAt(queued,'27,25').towerGuards).toBe(0)
 expect(queued.troops).toBe(s.troops)
 town.development.lots[watchtowers(town)[0].key].recovery=5
 expect(()=>reload(queued)).toThrow()
 s.stock.materials=99
 expect(develop(s,id,watchtower,'build',2)).toBe(s)
})
it('stacks towers across levels and upgrades to three and four defenders without crew or extra upkeep',()=>{
 let {s}=start()
 s.city.progress=civicPlans.map(p=>p[1])
 s=develop(s,CAPITAL,civicPlans.length,'build')
 advanceConstruction(s.city,cityPlans,deckCost.production)
 expect(develop(s,CAPITAL,watchtower,'build',centerPlot)).toBe(s)
 for(const plot of [upperPlot(0),upperPlot(2)])s=develop(s,CAPITAL,watchtower,'build',plot)
 advanceConstruction(s.city,cityPlans,80)
 const key=settlement(s,CAPITAL).layout[8]
 expect(develop(s,CAPITAL,key,'assign')).toBe(s)
 for(const level of [2,3]){
   s=reload(develop(s,CAPITAL,key,'upgrade'))
   advanceConstruction(s.city,cityPlans,64)
   expect(defenseAt(reload(s),CAPITAL).towerGuards).toBe(level+3)
   expect(ledger(s).costs.Watchtowers).toBe(4)
 }
 expect(develop(s,CAPITAL,key,'upgrade')).toBe(s)
})
it('keeps casualties local across manual defense, saves and staggered replacements',()=>{
 const {s,id}=start()
 let n=develop(develop(s,id,watchtower,'build',0),id,watchtower,'build',2)
 advanceConstruction(n.realm.villages[id].city!,localPlans,80)
 const guards=()=>defenseAt(n,id).towers
 const [a,b]=guards()
 n=reload(beginDefense(attack(n,id)))
 const battle=n.battle!
 expect(battle.squads.filter(u=>u.source===a.source)).toHaveLength(2)
 expect(battle.squads.filter(u=>u.source===b.source)).toHaveLength(2)
 const survivor=battle.squads.find(u=>u.source===b.source)!
 battle.squads=battle.squads.filter(u=>!u.enemy&&(u.source===-1||u===survivor))
 n=reload(resolveBattle(n))
 expect(n.troops).toBe(s.troops)
 expect(n.realm.armies).toEqual(s.realm.armies)
 expect(guards().map(t=>t.ready)).toEqual([0,1])
 expect(defenseAt(n,CAPITAL).towerGuards).toBe(0)
 n=reload(endTurn(n))
 expect(guards().map(t=>t.next)).toEqual([1,1])
 n=reload(endTurn(n))
 expect(guards().map(t=>t.ready)).toEqual([1,2])
 n=reload(endTurn(endTurn(n)))
 expect(guards().map(t=>t.ready)).toEqual([2,2])
})
it('preserves undeployed guards across reserve swaps and only replaces losses in auto-resolve',()=>{
 let {s}=start()
 for(const plot of [0,1,2])s=develop(s,CAPITAL,watchtower,'build',plot)
 advanceConstruction(s.city,cityPlans,120)
 const prepared=beginDefense(attack(s))
 const b=prepared.battle!
 expect(unitsLeft(b)).toBe(9)
 expect(reserveChoices(b)[0].name).toBe('Watchtower')
 const swapped=swapReserve(b,b.squads[0].id,0)
 swapped.squads=swapped.squads.filter(u=>!u.enemy)
 const win=resolveBattle(reload({...prepared,battle:swapped}))
 expect(reserve(win)).toBe(reserve(s))
 expect(defenseAt(win,CAPITAL).towerGuards).toBe(6)
 const {s:base,id}=start()
 const town=develop(base,id,watchtower,'build',0)
 advanceConstruction(town.realm.villages[id].city!,localPlans,40)
 const incoming=attack(town,id,80)
 const forecast=attackForecast(beginDefense(incoming))!
 expect(forecast.outcome).toBe('Defeat')
 const lost=reload(autoDefend(incoming))
 expect(defenseAt(lost,id).towerGuards).toBe(0)
 expect(lost.troops).toBe(base.troops)
 expect(lost.realm.armies).toEqual(base.realm.armies)
 lost.realm.villages[id].status='Occupied'
 expect(ledger(lost).costs.Watchtowers).toBe(0)
 expect(endTurn(lost).realm.villages[id].city).toEqual(lost.realm.villages[id].city)
})
