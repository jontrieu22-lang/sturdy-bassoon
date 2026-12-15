import {deployed} from './reserves'
import {reserveStart} from './reserves'
import {startCombat} from '../src/deployment'
import {learn} from './researchFixtures'
import {it,expect} from 'vitest'
import {availableBuildings,startBuilding,initialState,CAPITAL,serialize,deserialize,endTurn,world,facility,income} from '../src/game'
import {assemble} from '../src/assembly'
import {beginBattle,resolveBattle,roles,role,nextRound} from '../src/battle'
import {checkResult,connected,expenses,exploreSite,promote,reorganize,repair,specialize,treaty,truce,visibleForce} from '../src/campaign'
import {reserve,strength,speed,refreshMarch} from '../src/realm'
import {buildTown} from '../src/towns'
import {destinations} from '../src/movement'

function army(){
 const s=learn(reserveStart(42),'cavalry','artillery','roads')
 s.realm.gold=140;s.stock.materials=600
 const n=deployed(s,{line:2,rider:1,battery:1})
 n.realm.gold=500
 return n
}
function contact(s:ReturnType<typeof army>,tile='26,25'){
 s.campaign.forces.push({id:10,tile,kind:'Legion',owner:'19,20',count:10,goal:CAPITAL})
}
it('allows field battles and removes only the defeated force',()=>{
 const s=army()
 contact(s)
 expect(destinations(s,1).get('26,25')).toBe('Encounter')
 const n=beginBattle(s,'26,25',1),b=n.battle!
 expect(b.force).toBe(10)
 for(const u of b.squads)expect(u.ap).toBe(roles[role(u)].ap+Number(!u.enemy))
 for(const u of nextRound(startCombat(b)).squads)expect(u.ap).toBe(roles[role(u)].ap)
 b.squads=b.squads.filter(u=>!u.enemy)
 const won=resolveBattle(n)
 expect(won.campaign.forces).toHaveLength(0)
 expect(won.realm.cities).toHaveLength(0)
 expect(won.realm.armies[0].experience).toEqual(Array(20).fill(15))
 expect(visibleForce(s,'26,25')?.count).toBe(10)
})
it('holds a truce, then breaks it on attack',()=>{
 const s=army()
 contact(s)
 const n=endTurn(truce(s,'19,20'))
 expect(n.campaign.rivals[0].pact).toBe(7)
 expect(n.campaign.forces[0].count).toBe(10)
 expect(beginBattle(n,'26,25',1).campaign.rivals[0].pact).toBe(0)
})
it('transfers veteran squads and merges without duplicating troops or movement',()=>{
 const s=deployed(army(),{line:1,battery:0,rider:0})
 const a=s.realm.armies[0]
 for(let i=0;i<10;i++)promote(a)
 expect(strength(s,a)).toBeGreaterThan(20)
 const moved=reorganize(s,1,2,'rider')
 expect(moved.realm.armies[1].experience?.filter(x=>x===60)).toHaveLength(5)
 const merged=reorganize(moved,1,2)
 expect(merged.realm.armies[0].count).toBe(25)
 expect(reserve(merged)).toBe(0)
 s.realm.armies[0].spent=1
 expect(reorganize(s,1,2,'rider')).toBe(s)
 const afterMove=reorganize(s,1,2)
 expect(afterMove.realm.armies[0].spent).toBe(1)
 expect(speed(afterMove,afterMove.realm.armies[0])).toBe(3)
})
it('merges only companies on the same tile, retaining their roster, equipment and history',()=>{
 const s=deployed(army(),{line:1,battery:0,rider:0})
 const [a,b]=s.realm.armies
 a.tile='26,25'
 expect(reorganize(s,1,2)).toBe(s)
 expect(reorganize(s,1,1)).toBe(s)
 b.tile=a.tile
 Object.assign(a,{spent:2,heavy:true,walker:true,leader:true,supply:4,roadMove:1,
   wounds:Array(20).fill(3),experience:Array(20).fill(2),squadNames:{line:['First','Second']}})
 Object.assign(b,{spent:1,commander:2})
 const n=deserialize(serialize(reorganize(s,1,2)))
 expect(n.realm.armies).toHaveLength(1)
 const merged=n.realm.armies[0]
 expect(merged).toMatchObject({id:2,tile:'26,25',count:25,spent:2,heavy:true,walker:true,leader:true,commander:2,
   roadMove:0,squadNames:{line:['','First','Second']}})
 expect(merged.wounds).toEqual([...Array(5).fill(0),...a.wounds!])
 expect(merged.experience).toEqual([...b.experience!,...a.experience!])
 expect(merged.roster).toEqual([...b.roster!,...a.roster!])
 expect(destinations(n,2).size).toBe(0)
 expect(reserve(n)).toBe(reserve(s))
 expect(s.realm.armies).toHaveLength(2)
})
it('applies the new march rate immediately and never grants banked moves on a merge',()=>{
 const s=deployed(army(),{line:1,battery:0,rider:0})
 for(const a of s.realm.armies){a.count=60;a.roster=Array(60).fill('line')}
 const n=reorganize(s,1,2),a=n.realm.armies[0]
 expect(speed(n,a)).toBe(0)
 refreshMarch(n,a)
 expect(speed(n,a)).toBe(0)
 refreshMarch(n,a)
 expect(speed(n,a)).toBe(1)
 s.realm.armies[0].count=110
 s.realm.armies[0].marchCredit=4
 s.realm.armies[1].count=110
 s.realm.armies[1].marchCredit=8
 expect(reorganize(s,1,2).realm.armies[0].marchCredit).toBe(4)
})
it('annexes after three protected turns and can specialize a linked town',()=>{
 const s=army(),id=Object.keys(s.realm.villages)[0]
 let n=treaty(treaty(s,id,'trade'),id,'protect')
 expect(expenses(n).trade).toBe(4)
 expect(treaty(n,id,'annex')).toBe(n)
 for(let i=0;i<3;i++)n=endTurn(n)
 n=treaty(n,id,'annex')
 expect(n.realm.villages[id].status).toBe('Claimed')
 n.stock.materials=1000
 n=specialize(buildTown(buildTown(n,id,'grow'),id,'road'),id,3)
 expect(expenses(n).trade).toBe(15)
 const food=income(n).supplies
 contact(n,n.realm.villages[id].road![1])
 expect(connected(n,id)).toBe(false)
 expect(expenses(n).trade).toBe(0)
 expect(income(n).supplies).toBeLessThan(food)
})
it('handles unpaid wage losses, recovery, fort repairs and one-time expeditions',()=>{
 const s=army(),a=s.realm.armies[0]
 a.tile='12,12';s.realm.gold=0;s.outposts=['27,25','28,25','29,25','30,25','31,25']
 const n=endTurn(s)
 expect(n.troops).toBe(20)
 expect(n.realm.armies[0].wounds).toEqual(Array(20).fill(0).fill(4,15))
 n.campaign.fort=60
 const fixed=repair(n)
 expect(fixed.campaign.fort).toBe(80)
 expect(repair(fixed)).toBe(fixed)
 fixed.campaign.sites[CAPITAL]='Vault colony'
 const e=exploreSite(fixed,CAPITAL)
 expect(e.civilians).toBe(fixed.civilians+60)
 expect(exploreSite(e,CAPITAL)).toBe(e)
})
it('allows continued play after reaching former victory thresholds',()=>{
 for(const goal of ['Restoration','Technological','Industrial','Domination']){
   const s=initialState(42)
   if(goal==='Restoration'||goal==='Industrial'){
     for(const [id,v] of Object.entries(s.realm.villages).slice(0,goal==='Industrial'?3:5)){
       v.status='Claimed';v.level=1;v.road=[id,CAPITAL]
     }
     if(goal==='Restoration')s.civilians=900
     else{s.factory=4;s.city.online=world(s).filter(t=>facility(t)==='Foundry').slice(0,2).map(t=>t.id)}
   }else if(goal==='Technological'){
     learn(s,'ai');s.tech=3;s.city.online=world(s).filter(t=>facility(t)==='Laboratory').slice(0,3).map(t=>t.id)
   }else s.realm.cities=['19,20','33,14','36,26','22,37','14,31']
   checkResult(s)
   expect(s.campaign.result).toBe('')
 }
})
it('reopens old victory saves without losing progress',()=>{
 for(const goal of ['Survival','Restoration','Technological','Industrial','Domination']){
   const world=endTurn(initialState(42))
   world.campaign.result=goal
   const resumed=deserialize(serialize(world))
   expect(resumed.research).toEqual(world.research)
   expect(endTurn(resumed).turn).toBe(3)
 }
})
it('keeps a defended world playable past turn 50 and retains capital defeat',()=>{
 for(const defend of [false,true]){
   let s=initialState(42)
   while(s.turn<55&&!s.campaign.result){
     if(defend&&s.city.active<0){
       const project=[5,0,6,1,4].find(i=>availableBuildings(s).includes(i))
       if(project!==undefined)s=startBuilding(s,project)
     }
     if(defend&&s.realm.gold>=75&&s.realm.armies.length<5)s=assemble(s,{line:3,rider:0,battery:0})
     s=deserialize(serialize(endTurn(s,'auto')))
     expect(reserve(s)).toBeGreaterThanOrEqual(0)
   }
   expect(s.campaign.result).toBe(defend?'':'Defeat')
   if(defend){
     expect(s.campaign.awakened).toBe(false)
     expect(endTurn(s).turn).toBe(56)
   }else expect(endTurn(s)).toBe(s)
 }
},30000)
