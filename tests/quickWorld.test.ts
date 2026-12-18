import {expect,it} from 'vitest'
import {beginBattle,resolveBattle} from '../src/battle'
import {conquerCapital} from '../src/campaign'
import {CAPITAL,deserialize,discover,distance,endTurn,groundRoutes,initialState,newWorld,serialize,tileById,world} from '../src/game'
import {isRelic,reachableLand} from '../src/legacy'
import {industries} from '../src/provinces'
import {milestones} from '../src/milestones'

it('defaults to Quick conquest and keeps older maps with the same seed intact',()=>{
 const quick=newWorld(undefined,42),old=initialState(42)
 expect(world(quick)).toHaveLength(441)
 expect(tileById('15,15',quick)).toBe(world(quick)[0])
 expect(tileById('35,35',quick)).toBe(world(quick)[440])
 expect(tileById('36,15',quick)).toBeUndefined()
 expect(tileById('14,35',quick)).toBeUndefined()
 expect(old.compact).toBeUndefined()
 old.explored.push('0,0')
 const grand=deserialize(serialize(old))
 expect(world(grand)).toHaveLength(2500)
 expect(grand.explored).toContain('0,0')
 expect(grand.campaign.rivals).toHaveLength(5)
 expect(milestones(grand).some(m=>m.id==='conquest')).toBe(false)
 expect(world(quick)).toEqual(world(deserialize(serialize(quick))))
 expect(newWorld('quick',42).realm.villages).toEqual(quick.realm.villages)
})

it('places nearby capitals, industries, camps and reachable resources on the shorter map',()=>{
 for(const seed of [...Array.from({length:25},(_,i)=>i),90,145,971]){
   const s=newWorld('quick',seed),home=tileById(CAPITAL,s)!,land=reachableLand(s)
   expect(s.campaign.rivals.map(r=>distance(home,tileById(r.home,s)!))).toEqual([7,8,8])
   for(const r of s.campaign.rivals){
     expect(s.explored).not.toContain(r.home)
     expect(world(s).some(t=>land.has(t.id)&&distance(t,tileById(r.home,s)!)===2)).toBe(true)
   }
   const villages=Object.values(s.realm.villages)
   expect(villages).toHaveLength(12)
   for(const kind of industries)expect(villages.filter(v=>v.installation===kind)).toHaveLength(2)
   expect(Object.keys(s.campaign.camps)).toHaveLength(4)
   expect(Object.values(s.campaign.sites).filter(isRelic)).toHaveLength(3)
   expect(new Set(Object.values(s.resourceSites)).size).toBe(4)
   const routes=groundRoutes(s)
   expect(Object.entries(s.resourceSites).some(([id,kind])=>kind==='materials'&&routes.has(id))).toBe(true)
   expect(Object.entries(s.resourceSites).some(([id,kind])=>kind==='gold'&&distance(home,tileById(id,s)!)<=6)).toBe(true)
 }
})

it('keeps exploration in bounds through automated turns and saves',()=>{
 let s=newWorld('quick',3)
 const edge=world(s).find(t=>t.q===15&&t.terrain==='waste')!
 s.scout.tile=edge.id
 discover(s)
 for(let i=0;i<8;i++)s=deserialize(serialize(endTurn(s,'auto')))
 expect(s.turn).toBe(9)
 expect(s.explored).toContain(edge.id)
 expect(s.explored.every(id=>tileById(id,s))).toBe(true)
})

it('records a win only on taking the last rival capital and allows play to continue',()=>{
 const s=newWorld('quick',42)
 for(const r of s.campaign.rivals.slice(0,2))conquerCapital(s,r.home)
 const a=s.realm.armies[0]
 a.tile='23,33'
 discover(s)
 expect(s.campaign.milestones.conquest).toBeUndefined()
 const assault=beginBattle(s,s.campaign.rivals[2].home,a.id)
 const b=assault.battle!
 b.squads=b.squads.filter(u=>!u.enemy)
 b.enemyUnits=[]
 b.reinforcements=0
 b.deploying=false
 const victory=resolveBattle(assault,undefined,{},true)
 expect(victory.campaign.milestones.conquest).toBe(1)
 const next=endTurn(deserialize(serialize(victory)),'auto')
 expect(next.turn).toBe(2)
 expect(next.campaign.milestones.conquest).toBe(1)
})
