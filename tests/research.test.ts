import {deployed} from './reserves'
import {reserveStart} from './reserves'
import {startCombat} from '../src/deployment'
import {describe,it,expect} from 'vitest'
import {initialState,endTurn,serialize,deserialize,startJob,blocked,income,setCouncilOrder,councilPlan,approveAdvice,world,facility,restart,groundRoutes,CAPITAL,distance,type State} from '../src/game'
import {saveCard,releaseCard,advanceResearch,technologies,disciplines,technology,eligible,drawResearch,researchContext,discoveryWeight,researchChoices,researchRate,startDiscovery,cancelDiscovery,hasTechnology,runOperation,refitCompany} from '../src/research'
import {assemble} from '../src/assembly'
import {buildFarm,buildMarket,splitCompany,assignCommander,strength,march,recoverTroops} from '../src/realm'
import {townQuote,buildTown} from '../src/towns'
import {armyRoutes} from '../src/movement'
import {act,exercise,beginBattle,researchAbility,roles,role} from '../src/battle'
import {resettle} from '../src/transit'
import {learn} from './researchFixtures'
function rich(seed=42){const s=reserveStart(seed);s.stock={materials:100000,supplies:100000,data:100000};s.realm.gold=100000;return s}
function finish(s:State){for(let i=0;s.research.active&&i<1000;i++)s=endTurn(s,'auto');return s}
function offer(s:State,id:string){s.research.offers=[id,...eligible(s.research).map(t=>t.id).filter(x=>x!==id)].slice(0,3);return s}

describe('five-discipline research cycle',()=>{
 it('has 35 breakthroughs and ten independent upgrades and no prerequisite cycles',()=>{
  expect(technologies).toHaveLength(45);expect(new Set(technologies.map(t=>t.id)).size).toBe(45)
  for(const d of Object.keys(disciplines))expect(technologies.filter(t=>t.discipline===d&&t.kind==='breakthrough').length).toBeGreaterThanOrEqual(6)
  const reached=new Set<string>();for(let i=0;i<technologies.length;i++)for(const t of technologies)if(t.requires.every(id=>reached.has(id)))reached.add(t.id)
  expect(reached.size).toBe(45);expect(technologies.every(t=>t.points>0&&t.unlock.length>10)).toBe(true)
 })
 it('starts any offered card at zero and finishes Agriculture on the fourth turn end',()=>{
  const s=initialState(42)
  s.realm.gold=0
  expect(s.stock.data).toBe(0)
  for(const id of s.research.offers)expect(startDiscovery(s,id).research.active?.id).toBe(id)
  let n=startDiscovery(s,'agriculture')
  for(let i=1;i<=3;i++){
   n=endTurn(n)
   expect(n.research.active?.progress).toBe(i*12)
  }
  expect(endTurn(n).research.completed).toContain('agriculture')
 })
 it('retains cancellation refunds for prepaid saves',()=>{
  const n=startDiscovery(initialState(42),'agriculture')
  n.research.active!.cost.data=40
  expect(cancelDiscovery(deserialize(serialize(n))).stock.data).toBe(40)
 })
 it('reserves one random choice across redraws for a single fee',()=>{
  const s=rich(),id=s.research.offers[1],n=saveCard(s,id)
  expect(n.realm.gold).toBe(s.realm.gold-10)
  expect(saveCard(n,id)).toBe(n)
  expect(saveCard(s,'agriculture')).toBe(s)
  const next=deserialize(serialize(finish(startDiscovery(n,'agriculture'))))
  expect(next.research.offers).toContain(id)
  expect(startDiscovery(next,id,'scholar')).toBe(next)
  expect(releaseCard(next).research.saved).toBeUndefined()
  expect(releaseCard(next).realm.gold).toBe(next.realm.gold)
  expect(finish(startDiscovery(next,id)).research.saved).toBeUndefined()
 })
 it('starts for free, takes multiple turns, and applies production only on later turns',()=>{
  const s=rich(),n=startDiscovery(s,'agriculture')
  expect(n.realm.gold).toBe(s.realm.gold);expect(n.stock.data).toBe(s.stock.data)
  expect(n.research.completed).toEqual([]);expect(startDiscovery(n,'agriculture')).toBe(n)
  const first=endTurn(n);expect(first.research.active?.progress).toBe(researchRate(n));expect(income(first).supplies).toBe(income(s).supplies)
  const completed=finish(first);expect(completed.research.completed).toContain('agriculture');const without=structuredClone(completed);without.research.completed=[];expect(income(completed).supplies-income(without).supplies).toBe(15)
  expect(deserialize(serialize(completed))).toEqual(completed)
 })
 it('saves offers, progress and random state; cancel cannot reroll',()=>{
  const s=rich(),n=endTurn(startDiscovery(s,'agriculture')),copy=deserialize(serialize(n))
  expect(copy).toEqual(n);expect(endTurn(copy)).toEqual(endTurn(n))
  const cancel=cancelDiscovery(n);expect(cancel.research.offers).toEqual(s.research.offers);expect(cancel.research.seed).toBe(s.research.seed)
  expect(cancel.stock.data).toBe(n.stock.data);expect(cancel.realm.gold).toBe(n.realm.gold)
  expect(cancelDiscovery(cancel)).toBe(cancel);expect(startDiscovery(s,'ai')).toBe(s)
  expect(startDiscovery(startJob(s,'research'),'agriculture').research.active).toBeUndefined()
  expect(blocked(startDiscovery(s,'agriculture'),'research')).toMatch(/underway/)
 })
 it('preserves choices when priorities change and weights Scholar and facilities',()=>{
  const s=learn(rich(),'agriculture'),lost=technology('mathematics')!,industry=technology('metallurgy')!
  const base={labs:0,foundries:0,priority:'balanced'}
  expect(discoveryWeight(s.research,lost,{...base,priority:'lost'})).toBeGreaterThan(discoveryWeight(s.research,lost,base))
  expect(discoveryWeight(s.research,lost,{...base,labs:2})).toBeGreaterThan(discoveryWeight(s.research,lost,base))
  expect(discoveryWeight(s.research,industry,{...base,foundries:2})).toBeGreaterThan(discoveryWeight(s.research,industry,base))
  const changed=setCouncilOrder(s,'scholar',{priority:'lost'});expect(changed.research).toEqual(s.research)
  let neutral=0,biased=0;const hands=new Set<string>()
  for(let i=0;i<400;i++){
   const r={...s.research,seed:Math.imul(i+1,2654435761)>>>0}
   const a=drawResearch(r,base),b=drawResearch(r,{labs:2,foundries:0,priority:'lost'})
   if(a.offers.includes('mathematics'))neutral++;if(b.offers.includes('mathematics'))biased++
   hands.add(a.offers.join(','));expect(new Set(a.offers).size).toBe(3)
  }
  expect(biased).toBeGreaterThan(neutral);expect(hands.size).toBeGreaterThan(10)
 })
 it('retains agriculture and guarantees Ironsides on turn ten without displacing work',()=>{
  let s=rich(1);s.turn=8;s=startDiscovery(s,'agriculture');const offers=[...s.research.offers],seed=s.research.seed
  expect(researchChoices(s)).not.toContain('ironsides');s=endTurn(endTurn(s))
  expect(researchChoices(s)).toContain('ironsides');expect(s.research.offers).toEqual(offers);expect(s.research.seed).toBe(seed);expect(s.research.active?.id).toBe('agriculture')
  expect(startDiscovery(s,'ironsides')).toBe(s)
  s=cancelDiscovery(s);expect(startDiscovery(s,'ironsides').research.active?.id).toBe('ironsides')
  for(let seed=0;seed<30;seed++)expect(initialState(seed).research.offers).toContain('agriculture')
 })
 it('allows skipped discoveries to return and completes the entire catalog with recovered blueprints across seeded campaigns',()=>{
  for(const seed of [1,42,8192]){
   let s=rich(seed)
   s.research.blueprints=['automata','ancients','administration','ai']
   for(let i=0;i<technologies.length;i++){
    const id=researchChoices(s)[0];expect(id).toBeTruthy();s=startDiscovery(s,id);for(let tick=0;s.research.active&&tick<1000;tick++){s.turn++;advanceResearch(s,[])}
    expect(s.research.active).toBeUndefined();expect(deserialize(serialize(s))).toEqual(s)
   }
   expect(s.research.completed).toHaveLength(45);expect(researchChoices(s)).toEqual([])
  }
 },15000)
})
describe('research delegation and persistence',()=>{
 it('uses the Scholar perk and can start without a spending budget',()=>{
  let s=setCouncilOrder(initialState(42),'scholar',{mode:'advise',priority:'industry'})
  s.stock.data=0;s.realm.gold=0
  expect(councilPlan(s,'scholar').researchId).toBe('agriculture')
  const approved=approveAdvice(s,'scholar');expect(approved.research.active?.delegated).toBe(true)
  expect(researchRate(approved)).toBe(Math.floor(income(s).data*1.25));expect(approved.council.scholar.spent.gold??0).toBe(0)
  expect(approveAdvice(approved,'scholar')).toBe(approved)
  expect(cancelDiscovery(approved).council.scholar.acted).toBe(true)
  s=setCouncilOrder(s,'scholar',{budget:{materials:100,supplies:100,data:0,gold:0}});expect(councilPlan(s,'scholar').status).toBe('ready')
  s=setCouncilOrder(s,'scholar',{budget:{materials:100,supplies:100,data:100,gold:0}});expect(councilPlan(s,'scholar').status).toBe('ready')
 })
 it('migrates old unlocks and preserves maps, units and prepaid extraction jobs',()=>{
  const old=JSON.parse(serialize(startJob(rich(),'research')));delete old.research;old.version=2;old.realm.levels=[5,5,5]
  const n=deserialize(JSON.stringify(old));expect(n.version).toBe(3);expect(n.jobs).toEqual(old.jobs);expect(n.stock).toEqual(old.stock);expect(n.explored).toEqual(old.explored)
  for(const id of ['ai','cavalry','artillery','townships','roads','civil-service'])expect(hasTechnology(n,id)).toBe(true)
  expect(deserialize(serialize(n))).toEqual(n)
 })
 it('rejects unknown IDs, impossible prerequisites, damaged offers and refund inflation',()=>{
  const s=rich()
  for(const research of [null,{...s.research,completed:['ai']},{...s.research,offers:['agriculture','agriculture']},{...s.research,seed:-1},{...s.research,active:0}])expect(()=>deserialize(JSON.stringify({...s,research}))).toThrow()
  const n=startDiscovery(s,'agriculture');n.research.active!.cost.data=9999;expect(()=>deserialize(serialize(n))).toThrow()
 })
})
describe('technology unlocks change playable capabilities',()=>{
 it('gates recruitment, farms, markets, splitting and commanders in simulation rules',()=>{
  let s=rich();expect(assemble(s,{line:0,rider:1,battery:0})).toBe(s);expect(assemble(s,{line:0,rider:0,battery:1})).toBe(s)
  expect(buildFarm(s)).toBe(s);expect(buildMarket(s)).toBe(s)
  learn(s,'agriculture','cavalry','artillery','steam','professional');s=deployed(s,{line:1,rider:1,battery:1})
  expect(s.realm.armies[0].roster).toEqual([...Array(5).fill('line'),...Array(5).fill('rider'),...Array(5).fill('battery')])
  expect(buildFarm(s).realm.farm).toBe(1);expect(buildMarket(s).realm.market).toBe(true)
  expect(splitCompany(s,1).realm.armies).toHaveLength(2);expect(assignCommander(s,1).realm.armies[0].leader).toBe(true)
 })
 it('starts with township development and roads, then unlocks trade towns and a fifth crew',()=>{
  const s=rich(),id=Object.keys(s.realm.villages)[0];s.realm.villages[id].status='Claimed'
  expect(townQuote(s,id,'grow')).toBeDefined();learn(s,'townships');const town=buildTown(s,id,'grow');expect(town.realm.villages[id].level).toBe(1)
  expect(townQuote(town,id,'road')?.benefit).toContain('+10%')
  expect(buildTown(town,id,'grow')).toBe(town)
  learn(town,'roads','commerce')
  expect(townQuote(town,id,'road')?.benefit).toContain('+25%')
  expect(buildTown(town,id,'grow').realm.villages[id].level).toBe(2)
  let crews=rich();for(let i=0;i<4;i++)crews=startJob(crews,'recruit');expect(startJob(crews,'recruit')).toBe(crews);learn(crews,'mass-production');expect(startJob(crews,'recruit').jobs).toHaveLength(5)
 })
 it('supports armor and walker refits with costs, movement and battle effects',()=>{
  let s=deployed(rich(),{line:4,rider:0,battery:0});expect(refitCompany(s,1,'heavy')).toBe(s)
  learn(s,'ironsides');const light=strength(s,s.realm.armies[0]);s=refitCompany(s,1,'heavy');expect(strength(s,s.realm.armies[0])).toBeGreaterThan(light);expect(s.realm.armies[0].spent).toBe(99)
  s=endTurn(s);learn(s,'walkers');const before=s.stock.materials;s=refitCompany(s,1,'walker');expect(s.stock.materials).toBe(before-100);expect(s.realm.armies[0].walker).toBe(true)
  expect(refitCompany(s,1,'walker')).toBe(s);expect(deserialize(serialize(s))).toEqual(s)
  const practice=exercise(learn(initialState(42),'walkers'));practice.realm.armies[0].walker=true;practice.realm.armies[0].heavy=true;practice.realm.armies[0].spent=0
  const target=practice.battle!.target;delete practice.battle
  expect(beginBattle(practice,target,practice.realm.armies[0].id).battle!.stride).toBe(3)
 })
 it('unlocks bridges and keeps movement planning consistent with execution',()=>{
  const s=rich(),water=world(s).find(t=>t.terrain==='water'&&world(s).some(n=>distance(t,n)===1&&n.terrain!=='water'))!
  const from=world(s).find(t=>distance(t,water)===1&&t.terrain!=='water')!
  s.scout.tile=from.id;s.explored=world(s).map(t=>t.id);s.troops=20;s.realm.armies=[{id:1,tile:from.id,count:20,spent:0,heavy:false,leader:false}]
  expect(groundRoutes(s).has(water.id)).toBe(false);expect(armyRoutes(s,1).has(water.id)).toBe(false)
  learn(s,'bridges');expect(groundRoutes(s).has(water.id)).toBe(true);expect(armyRoutes(s,1).has(water.id)).toBe(true)
  const moved=march(s,s.realm.armies[0],water.id);expect(typeof moved).not.toBe('string')
 })
 it('enables remote facility recovery and persistent drone surveys',()=>{
  const s=rich(),lab=world(s).find(t=>facility(t)==='Laboratory'&&s.explored.includes(t.id))!
  expect(restart(s,lab.id).city.online).toContain(lab.id)
  learn(s,'mathematics')
  const restarted=restart(s,lab.id);expect(restarted.city.online).toContain(lab.id)
  learn(s,'computing')
  const seen=s.explored.length,n=runOperation(s,'survey');expect(n.explored.length).toBeGreaterThan(seen);expect(n.stock.data).toBe(s.stock.data-30);expect(runOperation(n,'survey')).toBe(n)
  expect(deserialize(serialize(n))).toEqual(n)
 })
 it('enforces research operation costs and shared once-per-turn limit',()=>{
  const s=rich();expect(runOperation(s,'synthesis')).toBe(s);learn(s,'chemistry','relief','commerce')
  const id=Object.keys(s.realm.villages)[0]
  Object.assign(s.realm.villages[id],{status:'Claimed',level:1})
  const n=runOperation(s,'synthesis');expect(n.stock.supplies).toBe(s.stock.supplies+50);expect(n.stock.data).toBe(s.stock.data-30);expect(resettle(n,CAPITAL,id)).toBe(n)
  const next=endTurn(n),settled=resettle(next,CAPITAL,id);expect(settled.civilians).toBe(next.civilians-30);expect(settled.realm.villages[id].city!.population).toBe(90);expect(settled.stock.supplies).toBe(next.stock.supplies-30)
  s.stock.data=29;expect(runOperation(s,'synthesis')).toBe(s)
 })
 it('unlocks wall attacks alongside one-use tactical abilities and saves the gap',()=>{
  const s=learn(rich(),'combined-arms','siegecraft','ai'),demo=exercise(s)
  const target=demo.battle!.target;delete demo.battle;demo.realm.armies[0].spent=0
  const campaign=beginBattle(demo,target,demo.realm.armies[0].id),b=startCombat(campaign.battle!)
  const first=b.squads.find(u=>!u.enemy)!;first.ap=0;first.attacked=true
  const ally=b.squads.find(u=>!u.enemy&&u.id!==first.id)!;ally.role='sapper';ally.pos=first.pos+1;ally.ap=2;ally.attacked=false
  const rally=researchAbility(b,'combined-arms');expect(rally.squads.find(u=>u.id===first.id)!.ap).toBe(1);expect(researchAbility(rally,'combined-arms')).toBe(rally)
  const override=researchAbility(rally,'ai',first.id);expect(override.squads.find(u=>u.id===first.id)!.ap).toBe(roles[role(first)].ap);expect(override.squads.find(u=>u.id===first.id)!.attacked).toBe(true)
  override.walls=[ally.pos+1,...override.walls.filter(p=>p!==ally.pos+1)];
  expect(override.researchAbilities).not.toContain('siegecraft')
  const breach=act(override,ally.id,ally.pos+1)
  expect(breach.walls).toHaveLength(override.walls.length-1)
  expect(breach.usedResearchAbilities).toEqual(['combined-arms','ai'])
  expect(breach.squads.find(u=>u.id===ally.id)).toMatchObject({ap:1,attacked:true})
  expect(deserialize(serialize({...campaign,battle:breach})).battle).toEqual(breach)
  const locked=exercise(initialState(42)).battle!;expect(researchAbility(locked,'ai')).toBe(locked)
 })
})
