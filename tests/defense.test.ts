import {expect,it} from 'vitest'
import {autoDefend,incomingAttack,type Force} from '../src/campaign'
import {beginBattle,beginDefense,forecast,nextRound,resolveBattle,role,roles,unitsLeft} from '../src/battle'
import {startCombat} from '../src/deployment'
import {CAPITAL,deserialize,endTurn,initialState,serialize,type State} from '../src/game'
import {reserve} from '../src/realm'

function raid(s:State,goal=CAPITAL,tile='26,25',count=20){
 const force:Force={id:s.campaign.serial++,tile,goal,count,kind:'Legion',owner:'19,20'}
 s.campaign.forces.push(force)
 return force
}
function victory(s:State){
 const b=s.battle!
 b.squads=b.squads.filter(u=>!u.enemy)
 b.reinforcements=0
 return resolveBattle(s)
}
function defeat(s:State){
 const b=s.battle!
 b.squads=b.squads.filter(u=>u.enemy)
 b.reserve=0
 return resolveBattle(s)
}
it('pauses each incoming attack once, across saves and without replaying the turn',()=>{
 const s=initialState(42)
 const first=raid(s),second=raid(s,CAPITAL,'25,26',5)
 const pending=endTurn(s)
 expect(pending.incoming?.map(i=>i.force)).toEqual([first.id,second.id])
 expect(pending.troops).toBe(s.troops)
 expect(endTurn(pending,'ask')).toBe(pending)
 const defending=beginDefense(deserialize(serialize(pending)))
 const b=defending.battle!
 expect(b).toMatchObject({defending:true,deploying:true,fortified:true,force:first.id})
 expect(autoDefend(defending)).toBe(defending)
 expect(resolveBattle(defending,'Retreat')).toBe(defending)
 const enemy=b.squads.find(u=>u.enemy)!,guard=b.squads[0]
 for(const u of b.squads)expect(u.ap).toBe(roles[role(u)].ap+Number(u.enemy))
 expect(forecast(b,enemy,guard).fort).toBe(1)
 expect(forecast(b,guard,enemy).fort).toBe(0)
 const round=nextRound(startCombat(b))
 for(const u of round.squads)expect(u.ap).toBe(roles[role(u)].ap)
 const next=victory(deserialize(serialize(defending)))
 expect(incomingAttack(next)?.force.id).toBe(second.id)
 expect(next.troops).toBe(s.troops)
 expect(next.campaign.forces.some(f=>f.id===first.id)).toBe(false)
 const held=autoDefend(next)
 expect(held.incoming).toBeUndefined()
 expect(autoDefend(held)).toBe(held)
 expect(held.turn).toBe(s.turn+1)
 expect(held.stock).toEqual(pending.stock)
 expect(held.campaign.fort).toBe(100)
})
it('keeps companies, reserve casualties, names, wounds and reinforcements separate',()=>{
 const s=initialState(42)
 s.realm.armies.push({id:s.realm.serial++,count:5,tile:CAPITAL,heavy:true,leader:false,spent:0,roster:Array(5).fill('line')})
 s.troops+=10
 raid(s)
 const n=beginDefense(endTurn(s)),b=n.battle!
 expect(unitsLeft(b)).toBe(8)
 const other=b.squads.find(u=>u.source===2)!
 other.nickname='Masons';other.hp-=3
 b.squads=b.squads.filter(u=>u.id!==1&&u.source!==0)
 const next=victory(n)
 expect(next.realm.armies.map(a=>a.count)).toEqual([10,5])
 expect(next.realm.armies[1].honors?.[0]?.nickname).toBe('Masons')
 expect(next.realm.armies[1].experience?.[0]).toBe(5)
 expect(next.realm.armies[1].wounds?.[0]).toBe(3)
 expect(next.troops).toBe(15)
 expect(reserve(next)).toBe(0)
})
it('can defend with militia alone and apply an occupation on defeat',()=>{
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 const v=s.realm.villages[id]
 v.status='Claimed'
 const attacker=raid(s,id,id)
 const n=beginDefense(endTurn(s))
 expect(n.battle?.company).toBe(0)
 expect(n.battle?.squads.filter(u=>!u.enemy).every(u=>u.source===-1)).toBe(true)
 const held=victory(structuredClone(n))
 expect(held.troops).toBe(s.troops)
 expect(held.realm.armies.length).toBe(s.realm.armies.length)
 const lost=defeat(n)
 expect(lost.realm.villages[id].status).toBe('Occupied')
 expect(lost.incoming).toBeUndefined()
 expect(lost.campaign.forces.some(f=>f.id===attacker.id)).toBe(false)
})
it('drops subsequent field attacks when the company is destroyed and retains enemy wounds',()=>{
 const s=initialState(42)
 s.realm.armies[0].tile='27,25'
 raid(s);raid(s,CAPITAL,'28,25')
 const n=beginDefense(endTurn(s))
 expect(n.incoming).toHaveLength(2)
 expect(n.battle?.fortified).toBe(false)
 n.battle!.squads.find(u=>u.enemy)!.hp=2
 const lost=defeat(n)
 expect(lost.campaign.forces[0].units?.[0].hp).toBe(2)
 expect(lost.realm.armies).toHaveLength(0)
 expect(lost.incoming).toBeUndefined()
 expect(lost.campaign.fort).toBe(100)
})
it('applies a capital breach once and ends a defeated world',()=>{
 const s=initialState(42)
 s.campaign.fort=10
 raid(s);raid(s,CAPITAL,'25,26')
 const lost=defeat(beginDefense(endTurn(s)))
 expect(lost.campaign.fort).toBe(0)
 expect(lost.campaign.result).toBe('Defeat')
 expect(lost.incoming).toBeUndefined()
 expect(lost.troops).toBe(0)
})
it('also grants opening initiative when a player attacks fortified defenders',()=>{
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 s.realm.villages[id].status='Occupied'
 const [q,r]=id.split(',').map(Number)
 s.realm.armies[0].tile=(q+1)+','+r
 s.explored.push(id)
 const b=beginBattle(s,id,1).battle!
 expect(b.fortified).toBe(true)
 for(const u of b.squads)expect(u.ap).toBe(roles[role(u)].ap+Number(!u.enemy))
})
