import {it,expect} from 'vitest'
import {formation,formations,place,startCombat} from '../src/deployment'
import {act,beginDefense,resolveBattle,unitsLeft,reserveChoices,swapReserve,damage,moveCosts,maxRange,inRange,unitMax,simulateBattle,columns} from '../src/battle'
import {attackForecast} from '../src/autoAttack'
import {autoDefend,defenseAt} from '../src/campaign'
import {changeConstruction,develop,repairTower,settlement} from '../src/construction'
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
it('stacks fixed pairs across levels and upgrades their health without crew or extra upkeep',()=>{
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
   const defense=defenseAt(reload(s),CAPITAL)
   expect(defense.towerGuards).toBe(4)
   expect(defense.towers.map(t=>t.hp)).toEqual([[8+level*2,8+level*2],[10,10]])
   expect(ledger(s).costs.Watchtowers).toBe(4)
 }
 expect(develop(s,CAPITAL,key,'upgrade')).toBe(s)
})
it('keeps separate tower damage after victory, days at peace and reload, until repaired',()=>{
 const {s,id}=start()
 let n=develop(develop(s,id,watchtower,'build',0),id,watchtower,'build',2)
 advanceConstruction(n.realm.villages[id].city!,localPlans,80)
 const guards=()=>defenseAt(n,id).towers
 const [a,b]=guards()
 n=reload(beginDefense(attack(n,id)))
 const battle=n.battle!
 expect(battle.squads.filter(u=>u.source===a.source)).toHaveLength(2)
 expect(battle.squads.filter(u=>u.source===b.source)).toHaveLength(2)
 const survivor=battle.squads.filter(u=>u.source===b.source)[1]
 survivor.hp=6
 battle.squads=battle.squads.filter(u=>!u.enemy&&(u.source===-1||u===survivor))
 n=reload(n)
 expect(n.battle!.squads.find(u=>u.id===survivor.id)?.hp).toBe(6)
 n=reload(resolveBattle(n))
 expect(n.troops).toBe(s.troops)
 expect(n.realm.armies).toEqual(s.realm.armies)
 expect(guards().map(t=>t.ready)).toEqual([0,1])
 expect(defenseAt(n,CAPITAL).towerGuards).toBe(0)
 n=reload(endTurn(endTurn(endTurn(endTurn(n)))))
 expect(guards().map(t=>t.hp)).toEqual([[0,0],[0,6]])
 const again=beginDefense(attack(structuredClone(n),id))
 const live=again.battle!.squads.filter(u=>u.towerMax)
 expect(live).toHaveLength(1)
 expect(live[0]).toMatchObject({hp:6,pos:survivor.pos})
 expect(repairTower(again,id,b.key,1)).toBe(again)
 const poor={...n,stock:{...n.stock,materials:19}}
 expect(repairTower(poor,id,b.key,1)).toBe(poor)
 const materials=n.stock.materials
 n=reload(repairTower(n,id,b.key,1))
 expect(n.stock.materials).toBe(materials-20)
 expect(guards().map(t=>t.hp)).toEqual([[0,0],[0,10]])
 expect(repairTower(n,id,b.key,1)).toBe(n)
 n=reload(repairTower(n,id,a.key,0))
 expect(n.stock.materials).toBe(materials-70)
 expect(guards().map(t=>t.hp)).toEqual([[10,0],[0,10]])
})
it('keeps towers on the field outside the mobile cap and saves auto-resolved destruction',()=>{
 let {s}=start()
 for(const plot of [0,1,2])s=develop(s,CAPITAL,watchtower,'build',plot)
 advanceConstruction(s.city,cityPlans,120)
 const prepared=beginDefense(attack(s))
 const b=prepared.battle!
 expect(unitsLeft(b)).toBe(9)
 expect(reserveChoices(b)).toEqual([])
 expect(b.squads.filter(u=>u.towerMax)).toHaveLength(6)
 b.squads=b.squads.filter(u=>!u.enemy)
 const win=resolveBattle(reload(prepared))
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
it('locks two elevated towers during formations, placement, movement, reserve swaps and auto-play',()=>{
 const {s}=start()
 s.troops=70
 const n=develop(s,CAPITAL,watchtower,'build',0)
 advanceConstruction(n.city,cityPlans,40)
 const b=beginDefense(attack(n)).battle!
 const towers=b.squads.filter(u=>u.towerMax)
 const [tower]=towers,ally=b.squads[0]
 expect(towers).toHaveLength(2)
 expect(b.squads.filter(u=>!u.enemy&&!u.towerMax)).toHaveLength(8)
 expect(reserveChoices(b).length).toBeGreaterThan(0)
 expect(swapReserve(b,tower.id,0)).toBe(b)
 expect(swapReserve(b,ally.id,0)).not.toBe(b)
 expect(place(b,tower.id,ally.pos)).toBe(b)
 expect(place(b,ally.id,tower.pos)).toBe(b)
 for(const shape of formations){
   const formed=formation(b,shape)
   expect(formed.squads.filter(u=>u.towerMax)).toEqual(towers)
   expect(new Set(formed.squads.map(u=>u.pos)).size).toBe(b.squads.length)
 }
 const live=startCombat(b)
 for(const u of towers){
   expect(live.hills).toContain(u.pos)
   expect(moveCosts(live,u).size).toBe(0)
   expect(maxRange(live,u)).toBe(5)
   expect(unitMax(u)).toBe(10)
 }
 const enemy=live.squads.find(u=>u.enemy)!
 enemy.pos=tower.pos+5
 live.walls=[]
 expect(inRange(live,tower,enemy.pos)).toBe(true)
 expect(inRange(live,tower,enemy.pos+1)).toBe(false)
 const shot=damage(live,tower,enemy)
 expect(shot).toBe(damage(live,{...tower,towerMax:undefined},enemy))
 expect(act(live,tower.id,tower.pos+columns)).toBe(live)
 const fired=act(live,tower.id,enemy.pos)
 expect(fired.squads.find(u=>u.id===enemy.id)?.hp??0).toBe(enemy.hp-shot)
 expect(fired.squads.find(u=>u.id===tower.id)?.attacked).toBe(true)
 const simulated=simulateBattle(fired)
 for(const u of simulated.squads.filter(u=>u.towerMax))expect(u.pos).toBe(towers.find(t=>t.id===u.id)?.pos)
})
it('carries the exact surviving HP from a victorious auto-resolve into the next attack',()=>{
 const {s,id}=start()
 const town=develop(s,id,watchtower,'build',0)
 advanceConstruction(town.realm.villages[id].city!,localPlans,40)
 const incoming=attack(town,id,20)
 const forecast=attackForecast(beginDefense(incoming))!
 expect(forecast.outcome).toBe('Victory')
 const expected=forecast.battle.squads.filter(u=>u.towerMax).map(u=>u.hp)
 expect(expected.some(hp=>hp>0&&hp<10)).toBe(true)
 const resolved=reload(autoDefend(incoming))
 expect(defenseAt(resolved,id).towers[0].hp).toEqual(expected)
 const next=beginDefense(attack(resolved,id)).battle!
 expect(next.squads.filter(u=>u.towerMax).map(u=>u.hp)).toEqual(expected)
})
it('rejects invalid health and keeps damage and ruined slots during upgrades',()=>{
 const s=develop(start().s,CAPITAL,watchtower,'build',0)
 advanceConstruction(s.city,cityPlans,40)
 const {lot,key}=watchtowers(s.city)[0]
 for(const hp of [[-1,0],[0,11],[5],[1.5,9]]){
   lot.towerHP=hp
   expect(()=>reload(s)).toThrow()
 }
 lot.towerHP=[0,6]
 const n=develop(s,CAPITAL,key,'upgrade')
 advanceConstruction(n.city,cityPlans,64)
 expect(defenseAt(reload(n),CAPITAL).towers[0].hp).toEqual([0,8])
})
