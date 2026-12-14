import {expect,it} from 'vitest'
import {attackForecast} from '../src/autoAttack'
import {beginDefense,resolveBattle} from '../src/battle'
import {autoDefend,breach,campaignTurn,conquerCapital,defeatForce,incomingAttack,safeDefenses,type Force} from '../src/campaign'
import {CAPITAL,deserialize,endTurn,initialState,serialize,visibleTiles,type State} from '../src/game'
import {factions} from '../src/provinces'
import {marchRaid,raidFromCamp} from '../src/raids'
import {rivalOutput,rivalTurn} from '../src/rivalIndustry'
import {warGoal} from '../src/rivalWars'
import {settleVillage} from '../src/realm'
import {fieldReports} from '../src/intelligence'

const reload=(s:State)=>deserialize(serialize(s))
function legion(s:State,count=5,tile='26,25'){
 const f:Force={id:s.campaign.serial++,tile,owner:factions[0].home,kind:'Legion',count,goal:CAPITAL}
 s.campaign.forces.push(f)
 return f
}
function away(){
 const s=initialState(42)
 s.realm.armies[0].tile='30,25'
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return s
}
it('only delegates lossless garrison wins with explicit consent, across reloads',()=>{
 const s=away()
 legion(s)
 const manual=endTurn(s)
 expect(incomingAttack(manual)).toBeDefined()
 expect(safeDefenses(manual)).toBe(manual)
 s.autoGarrison=true
 const n=endTurn(reload(s))
 expect(n.incoming).toBeUndefined()
 expect(n.battle).toBeUndefined()
 expect(n.log[0]).toContain('Garrison held')
 expect(n.campaign.forces).toEqual(autoDefend(manual).campaign.forces)
 expect(n.battleNumber).toBe(1)
 expect(n.troops).toBe(s.troops)
 expect(n.campaign.rivals[0].rebuildUntil).toBe(n.turn+5)
 const company=initialState(42)
 company.autoGarrison=true
 legion(company)
 expect(incomingAttack(endTurn(company))).toBeDefined()
})
it('asks before a forecast win that would lose a unit',()=>{
 const s=initialState(3)
 s.realm.armies[0].tile='30,25'
 s.autoGarrison=true
 legion(s,15)
 const n=endTurn(s)
 expect(attackForecast(beginDefense(n))).toMatchObject({outcome:'Victory',lost:1})
 expect(n.battleNumber).toBe(s.battleNumber)
})
it('pauses for a dangerous attack, then checks the next defense once after manual command',()=>{
 const s=away()
 s.autoGarrison=true
 const first=legion(s,75)
 legion(s,5,'25,26')
 const pending=endTurn(s)
 expect(pending.incoming).toHaveLength(2)
 expect(incomingAttack(pending)?.force.id).toBe(first.id)
 expect(pending.battleNumber).toBe(s.battleNumber)
 const n=beginDefense(reload(pending))
 n.battle!.squads=n.battle!.squads.filter(u=>!u.enemy)
 n.battle!.reinforcements=0
 const held=resolveBattle(n)
 expect(held.battleNumber).toBe(2)
 expect(held.incoming).toBeUndefined()
 expect(held.campaign.forces.filter(f=>f.kind==='Legion')).toHaveLength(0)
})
it('pauses paid training for four turns after a legion loss without pausing income',()=>{
 const s=initialState(7)
 s.turn=20
 const r=s.campaign.rivals[0]
 r.training={units:['line','rider','battery'],completed:1}
 defeatForce(s,legion(s))
 const n=reload(s),army=n.campaign.rivals[0]
 for(let t=21;t<=24;t++){
   n.turn=t
   expect(rivalTurn(n,0,factions[0],[])).toBeUndefined()
   expect(army.training?.completed).toBe(1)
 }
 expect(army.gold).toBeGreaterThan(r.gold)
 n.turn=25
 rivalTurn(n,0,factions[0],[])
 expect(army.training!.completed).toBeGreaterThan(1)
 expect(army.rebuildUntil).toBeUndefined()
})
it('leaves two turns to counterattack a legion after a breach',()=>{
 const s=away(),f=legion(s)
 breach(s,f,CAPITAL,[])
 s.incoming=[]
 for(const turn of [2,3,4]){
   s.turn=turn
   s.incoming=[]
   campaignTurn(s,[])
   expect(!!incomingAttack(s)).toBe(turn===4)
 }
})
it('warns three turns ahead, caps raids at one and sends survivors home without another attack',()=>{
 const s=away()
 s.campaign.rivals.forEach(r=>s.realm.cities.push(r.home))
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 const camp=Object.values(s.campaign.camps)[0]
 s.turn=17
 raidFromCamp(s,[])
 expect(s.campaign.raid).toMatchObject({origin:camp.tile,departure:20,owner:CAPITAL})
 const n=reload(s)
 n.turn=20
 raidFromCamp(n,[])
 const f=n.campaign.forces[0]
 expect(f.origin).toBe(camp.tile)
 n.turn=29
 raidFromCamp(n,[])
 expect(n.campaign.raid).toBeUndefined()
 const before=n.realm.gold
 breach(n,f,CAPITAL,[])
 expect(n.campaign.fort).toBe(100)
 expect(n.realm.gold).toBe(before-35)
 expect(f.goal).toBe(f.origin)
 expect(fieldReports(n).every(x=>x.order!=='Threatens')).toBe(true)
 for(let i=0;i<30&&n.campaign.forces.includes(f);i++)marchRaid(n,f,[])
 expect(n.campaign.forces).toHaveLength(0)
 expect(n.incoming).toBeUndefined()
})
it('targets rival holdings, pillages their budget, and abandons a cancelled raid',()=>{
 const s=initialState(42),r=s.campaign.rivals[0]
 const [id,v]=Object.entries(s.realm.villages)[0]
 v.patron=r.home
 const camp=Object.values(s.campaign.camps)[0]
 const [x,y]=id.split(',').map(Number)
 const near=(x+1)+','+y
 s.campaign.camps={[near]:{...camp,tile:near,goal:near}}
 s.turn=17
 raidFromCamp(s,[])
 expect(s.campaign.raid).toMatchObject({owner:r.home,goal:id})
 const f:Force={id:80,owner:'',origin:near,tile:x+','+(y+1),goal:id,count:10,kind:'Raiders'}
 marchRaid(s,f,[])
 expect(f.goal).toBe(near)
 expect([r.gold,r.materials]).toEqual([65,170])
 expect(s.realm.gold).toBe(100)
 s.campaign.camps[near].count=0
 s.turn=20
 raidFromCamp(s,[])
 expect(s.campaign.forces).toHaveLength(0)
 expect(s.campaign.raid).toBeUndefined()
})
it('pays stores once for conquest, never on liberation or repeated claims',()=>{
 const s=initialState(42),id=Object.keys(s.realm.villages)[0]
 const [gold,materials]=[s.realm.gold,s.stock.materials]
 const before=s.explored.length
 settleVillage(s,id,'Claimed')
 settleVillage(s,id,'Claimed')
 expect(s.explored.length).toBeGreaterThan(before)
 expect(s.explored.some(tile=>!visibleTiles(s).has(tile))).toBe(true)
 expect(s.realm.gold-gold).toBe(25)
 expect(s.stock.materials-materials).toBe(60)
 const home=s.campaign.rivals[0].home
 conquerCapital(s,home)
 conquerCapital(s,home)
 expect(s.realm.gold-gold).toBe(75)
 expect(s.stock.materials-materials).toBe(180)
})
it('makes empire preferences affect target selection and production',()=>{
 const s=initialState(42)
 const [red,brass,cinder,glass,west]=s.campaign.rivals
 s.turn=20
 for(const r of s.campaign.rivals)r.located=true
 s.realm.villages={}
 s.realm.armies=[]
 expect(warGoal(s,brass,brass.home,CAPITAL)).toBe(brass.home)
 expect(warGoal(s,west,west.home,CAPITAL)).toBe(CAPITAL)
 expect(rivalOutput(s,cinder,8).materials-rivalOutput(s,red,8).materials).toBe(12)
 expect(rivalOutput(s,glass,8).points-rivalOutput(s,red,8).points).toBe(1)
 s.realm.villages['20,20']={name:'Vale',status:'Neutral',defense:15}
 expect(warGoal(s,red,red.home,CAPITAL)).toBe('20,20')
})
