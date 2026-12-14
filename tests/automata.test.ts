import {expect,it} from 'vitest'
import {automata,automataRoster,automatonHP,automatonKinds,upgradeAutomaton} from '../src/automata'
import {autoAttack,attackForecast} from '../src/autoAttack'
import {automataExercise,beginBattle,beginDefense,continuePractice,forecast,nextRound,resolveBattle,role,roles,squadName,unitMax,type Squad} from '../src/battle'
import {forceRoster,forceStrength,survivingForce,type Force} from '../src/campaign'
import {startCombat} from '../src/deployment'
import {CAPITAL,deserialize,distance,endTurn,initialState,serialize,tileById,visibleTiles,world,type State} from '../src/game'
import {maxHP,squadSize} from '../src/roster'

const reload=(s:State)=>deserialize(serialize(s))
function encounter(count=30){
 const s=initialState(42),camp=Object.values(s.campaign.camps).find(f=>f.kind==='Automata')!
 camp.count=count
 const from=world(s).find(t=>t.terrain==='waste'&&distance(t,tileById(camp.tile,s)!)===1)!
 s.realm.armies[0].tile=from.id
 s.explored=[...new Set([...s.explored,...visibleTiles(s)])]
 return {s,camp,fight:beginBattle(s,camp.tile,1)}
}

it('keeps six cyborg identities inside Automata with lower HP than their human roles',()=>{
 expect(automatonKinds.map(k=>automata[k].name)).toEqual(['Rivet Jack','Stitcher','Pallbearer','Choir Spine','Crackjaw','The Foreclosed'])
 expect(automatonHP('rivet-jack')).toBe(7)
 expect(maxHP.line).toBe(10)
 for(const model of automatonKinds)expect(automatonHP(model)).toBeLessThan(maxHP[automata[model].role])
 const roster=automataRoster(28,0)
 expect(new Set(roster.map(u=>u.automaton)).size).toBe(6)
 expect(roster.reduce((n,u)=>n+u.crew,0)).toBe(28)
 expect(automataRoster(28,0)).toEqual(roster)
})

it('keeps ordinary Rogue raiders, human legions and their health unchanged',()=>{
 for(const kind of ['Raiders','Legion','Core'] as const){
   const f:Force={kind,id:1,owner:'',tile:CAPITAL,goal:CAPITAL,count:20}
   const roster=forceRoster(f)
   expect(roster.every(u=>!u.automaton&&u.hp===maxHP[u.role])).toBe(true)
 }
})

it('deploys Automata identities, names and health from existing camp encounters',()=>{
 const {camp,fight}=encounter()
 expect(camp.kind).toBe('Automata')
 expect(fight.battle?.name).toBe('Automaton camp')
 expect(fight.battle?.automata).toBe(true)
 const enemies=fight.battle!.squads.filter(u=>u.enemy)
 expect(enemies).toHaveLength(6)
 for(const u of enemies){
   expect(u.automaton).toBeDefined()
   expect(squadName(u)).toBe(automata[u.automaton!].name)
   expect(u.hp).toBe(unitMax(u))
   expect(u.hp).toBeLessThan(maxHP[role(u)])
 }
 expect(reload(fight).battle).toEqual(fight.battle)
})

it('does not accidentally treat a full-health Automaton as an injured human',()=>{
 const b=automataExercise(initialState(42)).battle!
 b.bonus=1;b.equipmentArmor=0;b.walls=[];b.cover=[];b.hills=[];b.fullCover=[];b.fortified=false
 for(const model of automatonKinds){
   const kind=automata[model].role
   const machine:Squad={id:100,enemy:true,automaton:model,role:kind,hp:automatonHP(model),ap:roles[kind].ap,pos:55,crew:5}
   const human:Squad={...machine,automaton:undefined,hp:maxHP[kind]}
   const target:Squad={id:101,enemy:false,role:'line',hp:10,ap:2,pos:55+(kind==='battery'?3:1),crew:5}
   b.squads=[machine,target]
   expect(forecast(b,machine,target).condition).toBe(1)
   expect(forecast(b,machine,target).loss).toBe(forecast(b,human,target).loss)
 }
 const jack=b.squads[0]={id:100,enemy:true,automaton:'rivet-jack',role:'line',hp:7,ap:2,pos:55,crew:5}
 const target=b.squads[1]={id:101,enemy:false,role:'line',hp:10,ap:2,pos:56,crew:5}
 expect(forecast(b,jack,target).base).toBe(4)
 expect(forecast(b,jack,target).loss).toBe(4)
 expect(forecast(b,{...jack,hp:3},target).loss).toBeLessThan(4)
})

it('preserves named wounded survivors and reserve identities across retreat and re-engagement',()=>{
 const {fight,camp}=encounter(50)
 fight.battle!.deploying=false
 const wounded=fight.battle!.squads.find(u=>u.enemy)!
 wounded.hp=1
 expect(fight.battle!.enemyUnits).toHaveLength(2)
 const model=wounded.automaton
 const next=reload(resolveBattle(fight,'Retreat'))
 const saved=next.campaign.camps[camp.tile]
 expect(saved.kind).toBe('Automata')
 expect(saved.units?.[0]).toMatchObject({hp:1,automaton:model})
 expect(saved.units).toHaveLength(10)
 expect(saved.units!.every(u=>u.automaton)).toBe(true)
 next.realm.armies[0].spent=0
 const again=beginBattle(next,camp.tile,1)
 expect(again.battle!.squads.find(u=>u.enemy)).toMatchObject({hp:1,automaton:model})
 expect(again.battle!.enemyUnits!.every(u=>u.automaton)).toBe(true)
})

it('uses the same cyborg units when Automata attack a player settlement',()=>{
 const s=initialState(42)
 const force:Force={id:s.campaign.serial++,kind:'Automata',tile:'26,25',goal:CAPITAL,owner:'',count:15}
 s.campaign.forces.push(force)
 const battle=beginDefense(endTurn(s)).battle!
 expect(battle.automata).toBe(true)
 expect(battle.squads.filter(u=>u.enemy).every(u=>u.automaton&&u.hp===automatonHP(u.automaton))).toBe(true)
})

it('carries cyborg identities into deployed enemy reinforcements',()=>{
 const {fight}=encounter(50)
 const b=startCombat(fight.battle!)
 const first=b.squads.find(u=>u.enemy)!
 b.squads=b.squads.filter(u=>u!==first)
 const next=nextRound(b)
 const late=next.squads.filter(u=>u.enemy&&u.id>=b.serial)
 expect(late.length).toBeGreaterThan(0)
 expect(late.every(u=>u.automaton&&u.hp<=automatonHP(u.automaton))).toBe(true)
})

it('migrates old Automata units once while preserving health fraction and manpower',()=>{
 const {s,camp}=encounter(10)
 camp.units=[{role:'line',hp:5,crew:5},{role:'rider',hp:3,crew:5}]
 const n=reload(s),saved=n.campaign.camps[camp.tile]
 expect(saved.units).toEqual([
   {role:'line',hp:4,crew:5,automaton:'rivet-jack'},
   {role:'rider',hp:2,crew:5,automaton:'crackjaw'},
 ])
 expect(saved.count).toBe(10)
 expect(reload(n)).toEqual(n)
 expect(upgradeAutomaton({role:'line',hp:1,crew:5},0).hp).toBe(1)
})

it('migrates an in-progress legacy Automata battle and its reserves without healing',()=>{
 const {fight}=encounter(50),b=fight.battle!
 delete b.automata
 for(const u of b.squads)if(u.enemy){delete u.automaton;u.hp=Math.ceil(maxHP[role(u)]/2)}
 for(const u of b.enemyUnits!){delete u.automaton;u.hp=Math.ceil(maxHP[u.role]/2)}
 const n=reload(fight)
 expect(n.battle?.automata).toBe(true)
 for(const u of n.battle!.squads.filter(u=>u.enemy))expect(u.hp).toBeLessThan(unitMax(u))
 expect(n.battle!.enemyUnits!.every(u=>u.automaton)).toBe(true)
 expect(reload(n).battle).toEqual(n.battle)
})

it('rejects unknown model IDs and mismatched model roles in saves',()=>{
 const {fight}=encounter()
 const invalid=JSON.parse(serialize(fight))
 invalid.battle.squads.find((u:Squad)=>u.enemy).automaton='unknown'
 expect(()=>deserialize(JSON.stringify(invalid))).toThrow('Invalid Automata unit')
 invalid.battle.squads.find((u:Squad)=>u.enemy).automaton='the-foreclosed'
 expect(()=>deserialize(JSON.stringify(invalid))).toThrow('Invalid Automata unit')
})

it('uses Automata health when weighting strategic wounds and consuming battle losses',()=>{
 const f:Force={kind:'Automata',count:5,id:1,tile:CAPITAL,goal:CAPITAL,owner:'',units:[{role:'line',hp:7,crew:5,automaton:'rivet-jack'}]}
 expect(forceStrength(f)).toBe(5)
 f.units![0].hp=3
 expect(forceStrength(f)).toBeCloseTo(5*(.2+.8*3/7))
 expect(survivingForce(f,1)).toEqual([{role:'line',hp:1,crew:5,automaton:'rivet-jack'}])
 expect(f.units![0].hp).toBe(3)
})

it('keeps manual and automatic encounters on the same saved unit definitions',()=>{
 const {fight}=encounter(10)
 const prediction=attackForecast(fight)!
 expect(autoAttack(reload(fight)).battle).toEqual(prediction.battle)
 expect(prediction.battle.squads.filter(u=>u.enemy).every(u=>u.automaton)).toBe(true)
})

it('makes all six units available in practice and keeps Automata in the next drill',()=>{
 const s=automataExercise(initialState(42)),b=s.battle!
 expect(b.practice).toBe(true)
 expect(b.name).toBe('Automata')
 expect(new Set(b.squads.filter(u=>u.enemy).map(u=>u.automaton))).toEqual(new Set(automatonKinds))
 b.squads=b.squads.filter(u=>!u.enemy);b.reinforcements=0
 const next=continuePractice(s,{},123)
 expect(next.battle?.automata).toBe(true)
 expect(next.battle?.name).toBe('Automata')
 expect(next.battle?.initialEnemies).toBe(6)
 expect(next.battle?.defense).toBe(6*squadSize)
})
