import {nextProject} from './strategy'
import {bounds,onMap,type WorldFormat} from './worldSize'
import {develop} from './construction'
import {developmentPlan} from './stewardTowns'
import {stewardRoute,validAssignment} from './stewardPioneers'
import {claimPrice,claimSite,extractionRate,facilityRates,improvements,seedResourceSites,siteTypes,claimIncome,siteRate,type SiteKind} from './resourceSites'
import {loadAutomata} from './automata'
import {recordMilestones} from './milestones'
import {armyDuty,duties} from './assignments'
import {scouting,assigned,hasPioneer,managed,pioneer,pioneerName,pioneers,type Pioneer} from './pioneers'
import {watchtower,towerMax,recoverGuards,buildingCount,buildingType,levelAt,planAt,plotLayout,catalog,populationWork,buildQueue,queueBuilding,advanceConstruction,capitalPlots,townPlots,output,reservePlot,validateDevelopment,emptyDevelopment} from './development'
import {deposit,depositBonus,loadRival} from './rivalIndustry'
import {workingSite,newMobilization,train,validateMobilization,type Mobilization} from './mobilization'
import {isRelic,seedLegacy,restored,remember,type Legacy} from './legacy'
import {commandPlan,executeCommand,type Order as CommandOrder} from './command'
import {exposedUntil,controller,siegeLimit,empires,capitalHeld,frontierPriority,installations} from './provinces'
import {settleFrontier,seedRegions} from './frontierVillages'
import {seedExpeditions} from './expeditions'
import {balance,consumeGoal,plans,resources,target,type Goal} from './economy'
import {numberRecruits,deployedUnits,equipmentUpkeep,enlistFood,materialCosts,maxHP,squadSize,companyRoster,unitGroups} from './roster'
import {initialTax,assessment,adjusted,policies} from './tax'
import {recoverBlueprint,migrateCatalog,initialResearch,hasTechnology,advanceResearch,migrateResearch,validateResearch,localOpportunity,researchChoices,researchBlocked,startDiscovery,technology,type Research} from './research'
import {safeDefenses,campaign,checkResult,campaignTurn,connected,forceAt,type Campaign} from './campaign'
import {localEconomy,advanceTown,townBuildings,localTowns,settleCapitals} from './townCity'
import {buildTown,roads,validateSiteRoads,type TownWork} from './towns'
import {seededRandom} from './random'
import {recoverTroops,refreshMarch,populate,realm,goldRate,type Realm} from './realm'
export type Resource = 'materials' | 'supplies' | 'data';
export type Stock = Record<Resource, number>;
export type JobKind = 'factory' | 'research' | 'recruit' | 'outpost' | 'extractor';
export type Tile = { id: string; q: number; r: number; terrain: 'waste' | 'ridge' | 'ruins' | 'water'; resource?: Resource; name?: string; rival?: boolean };
export type Job = { id: number; kind: JobKind; tile?: string; remaining: number; total: number; cost: CouncilStock };
export type CouncilRole = 'marshal' | 'steward' | 'scholar';
export type CouncilMode = 'off' | 'advise' | 'automate';
export type CouncilStock=Stock & {gold?:number}
export type CouncilOrder = { focusTown?:string;lastTown?:string;company?:number; autoCombat?:boolean; mode: CouncilMode; priority: string; budget: CouncilStock; reserve: CouncilStock; spent: CouncilStock; acted: boolean; skip: boolean; completed?: string };
export type Council = Record<CouncilRole, CouncilOrder>;
export const councilRoles: CouncilRole[] = ['steward', 'scholar', 'marshal'];
export const leaders = {
  marshal: { name: 'Mara Voss', title: 'Marshal', perk: 'Pathfinder', description: 'Choose a direction for Pioneers. Each company follows its own orders above.', priorities: { standby:'Pioneers stay put', defend:'Defend and reinforce', recover:'Regroup and replenish', nearby: 'Chart the frontier', east: 'Explore east', west: 'Explore west', north: 'Explore north', south: 'Explore south' } },
  steward: { name: 'Ivo Calder', title: 'Steward', perk: 'Salvage engineer', description: 'Saves 10% on materials for roads, village growth and industrial projects.', priorities: { balanced: 'Balanced development', pioneers:'Pioneers only', towns:'Towns & roads', gold:'Gold income', materials: 'Materials production', supplies: 'Food production' } },
  scholar: { name: 'Dr. Elara Quill', title: 'Scholar', perk: 'Archive specialist', description: 'Priorities favor future discoveries. Delegated breakthroughs progress 25% faster; extraction refinements take one fewer turn.', priorities: { balanced:'Explore all disciplines',industry:'Industry',military:'Military',civilization:'Civilization',engineering:'Engineering',lost:'Lost Technology',extraction:'Extraction refinements',conserve:'Conserve research reserves' } },
} as const;
const emptyStock = (): Stock => ({ materials: 0, supplies: 0, data: 0 });
export function initialCouncil(): Council {
  const order = (priority: string, budget: Stock): CouncilOrder => ({ mode: 'off', priority, budget, reserve: { materials: 60, supplies: 100, data: 10 }, spent: emptyStock(), acted: false, skip: false });
  return { marshal: order('nearby', {materials:materialCosts.line,supplies:enlistFood+4,data:0}), steward: order('balanced', {materials:200,supplies:40,data:0}), scholar: order('balanced', {materials:80,supplies:0,data:160}) };
}
export type State = { compact?:boolean; autoSkirmishes?:boolean; autoGarrison?:boolean; rivalWars?:boolean; incoming?:{force:number,tile:string}[]; mobilization:Mobilization; saving?:Goal; legacy?:Legacy; contributionXP?:boolean; frontierMap?:boolean; frontierSettled?:boolean; battleNumber?:number; tax:ReturnType<typeof initialTax>; campaign:Campaign; battle?:import('./battle').Battle; city:ReturnType<typeof cityState>; realm: Realm; research: Research; version: 3; council: Council; personalFocus: CouncilRole | 'none'; focusLocked: boolean; councilReports: { turn: number; entries: string[] }[]; seed: number; explored: string[]; scout: Pioneer; nextRegiment?:number; extraPioneers?: Pioneer[]; turn: number; stock: Stock; factory: number; tech: number; civilians: number; troops: number; outposts: string[]; claims: string[]; resourceSites: Record<string,SiteKind>; siteRoads: Record<string,string[]>; extractors: string[]; jobs: Job[]; nextId: number; log: string[] };
export const CAPITAL = '25,25';
export const SCOUT_MOVES = 2;
export const surveyRadius=(s:State)=>1+Math.min(2,buildingCount(s.city,civicPlans,3))
export const pioneerMoves=(s:State)=>SCOUT_MOVES+surveyRadius(s)-1
export const distance = (a: Pick<Tile, 'q' | 'r'>, b: Pick<Tile, 'q' | 'r'>) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
const cache = new Map<number, Tile[]>();
export function world(s: Pick<State, 'seed'|'frontierMap'|'rivalWars'|'compact'>): Tile[] {
  const key=s.seed+(s.frontierMap?2**32:0)+(s.rivalWars?2**33:0)+(s.compact?2**34:0)
  const cached = cache.get(key); if (cached) return cached;
  const random = seededRandom(s.seed)
  const {size,min}=bounds(s)
  const at=(q:number,r:number)=>result[(r-min)*size+q-min]
  const result: Tile[] = Array.from({ length: size * size }, (_, i) => {
    const q = min+i%size, r = min+Math.floor(i/size), n = random(), deposit = random();
    const terrain: Tile['terrain'] = n < .13 ? 'water' : n < .3 ? 'ridge' : n < .38 ? 'ruins' : 'waste';
    return { id: `${q},${r}`, q, r, terrain, resource: terrain === 'water' || terrain === 'ridge' ? undefined : deposit < .1 ? 'supplies' : deposit < .23 ? 'materials' : deposit < .29 ? 'data' : undefined };
  });
  // A viable opening: a walkable village perimeter, with all three resource types.
  for (const t of result) if (distance(t, {q:25,r:25}) <= 2) { t.terrain = 'waste'; t.rival = false; }
  const home = at(25,25); home.name = 'Ironhaven'; home.resource = undefined;
  const neighbors = [[26,25],[25,26],[24,26],[24,25],[25,24],[26,24]];
  const offset = Math.floor(random() * 6);
  (['materials','supplies','data'] as Resource[]).forEach((type, i) => { const [q,r] = neighbors[(offset + i * 2) % 6]; const t = at(q,r); t.resource = type; if(type === 'data') t.terrain = 'ruins'; });
  const [fq,fr]=neighbors[offset]
  at(2*fq-25,2*fr-25).terrain='ruins'
  const pasture=result.find(t=>distance(t,home)===2&&!t.resource&&t.terrain==='waste')
  if(pasture)pasture.resource='supplies'
  if(s.frontierMap){
    // Keep the six radial routes open. Alternate two clearings with a pass
    // between them, and guarantee a village site and a contested outer vein.
    const sector=Math.floor(random()*6)
    const radial=(steps:number,turn:number,side=0)=>{
      const [q,r]=neighbors[turn%6], [x,y]=neighbors[(turn+1)%6]
      return at(home.q+steps*(q-home.q)+side*(x-home.q),home.r+steps*(r-home.r)+side*(y-home.r))
    }
    for(const i of [0,3,1]){
      const tile=radial(1,sector+i,1)
      tile.terrain=i===1?'ridge':'waste'
      tile.resource=undefined
    }
    Object.assign(radial(3,sector),{terrain:'waste',resource:undefined})
    Object.assign(radial(2,sector,1),{terrain:'waste',resource:'materials'})
    if(!result.some(t=>distance(t,home)===2&&t.resource==='supplies'))radial(2,offset+1).resource='supplies'
  }
  // Remote rival enclaves remain entirely hidden until scouted.
  for (const {home,name} of empires(s)) {
    const [q,r]=home.split(',').map(Number)
    for (const t of result) if (distance(t,{q,r}) <= 1) {
      t.rival = true
      if(s.rivalWars&&t.terrain==='water')t.terrain='waste'
    }
    Object.assign(at(q,r), { terrain:'waste', name, resource:undefined });
  }
  if (cache.size >= 4) cache.delete(cache.keys().next().value!);
  cache.set(key, result); return result;
}
export function tileById(id: string, s: Pick<State, 'seed'|'frontierMap'|'rivalWars'|'compact'>): Tile | undefined {
  const [q,r] = id.split(',').map(Number);
  if(!Number.isInteger(q)||!Number.isInteger(r)||!onMap(s,q,r)||id!==`${q},${r}`)return
  const {size,min}=bounds(s)
  return world(s)[(r-min)*size+q-min]
}
export function rivalOwner(s:State,t:Tile){
  const owner=s.realm.frontier[t.id]??s.realm.villages[t.id]?.patron
  if(owner)return owner
  if(!t.rival)return
  const seat=s.campaign.rivals.find(r=>distance(tileById(r.home,s)!,t)<=1)
  if(seat&&!s.realm.cities.includes(seat.home))return controller(s,seat.home)
}
export function rivalLand(s:State,t:Tile){return !!(t.rival||s.realm.frontier[t.id]||s.realm.villages[t.id]?.patron)}
export function influence(s: State, t: Tile) {
  const v=s.realm.villages[t.id]
  if(v)return v.status==='Claimed'
  if(s.realm.frontier[t.id])return false
  if(s.claims.includes(t.id))return true
  if(!t.rival&&Object.entries(s.realm.villages).some(([key,v])=>v.status==='Claimed'&&v.level&&distance(tileById(key,s)!,t)<=v.level))return true
  return (!t.rival || s.realm.cities.some(id=>distance(tileById(id,s)!,t)<=1)) && [CAPITAL, ...s.realm.cities, ...s.outposts].some(id => distance(tileById(id,s)!, t) <= (id===CAPITAL?surveyRadius(s):1)); }
// Occupation suspends access. Existing facilities and extractors remain in the save.
function installed(s:State,id:string){
 const t=tileById(id,s)
 return !!t&&(influence(s,t)||Object.entries(s.realm.villages).some(([key,v])=>
   v.status==='Occupied'&&distance(tileById(key,s)!,t)<=(v.level??0)))
}
// Local vision adds new tiles. Previously charted tiles stay live at any distance.
function discoveryRange(s:State,seen=new Set<string>()){
  for(const id of s.claims)seen.add(id)
  for(const path of roads(s)) for(const id of path) seen.add(id)
  for (const [id, radius] of [[CAPITAL,3], ...Object.entries(s.realm.villages).filter(([,v])=>v.status==='Claimed').map(([id,v])=>[id,v.level??0]), ...s.realm.cities.map(id=>[id,3]), ...s.realm.armies.map(a=>[a.tile,1]), ...s.outposts.map(id => [id,2]), ...pioneers(s).map(({p})=>[p.tile,2])] as [string,number][]) {
    const center = tileById(id,s)!;
    for(let dq=-radius; dq<=radius; dq++) for(let dr=-radius; dr<=radius; dr++) {
      const t=tileById(`${center.q+dq},${center.r+dr}`,s); if(t && distance(center,t)<=radius) seen.add(t.id);
    }
  }
  return seen;
}
export function visibleTiles(s:State){
  return discoveryRange(s,new Set(s.explored))
}
export function discover(s:State){s.explored=[...visibleTiles(s)]}
// The original seeded scenario and tactical exercises use the full world.
export function initialState(seed?:number):State{return newWorld('grand',seed)}
export function newWorld(format:WorldFormat='quick',seed=crypto.getRandomValues(new Uint32Array(1))[0]):State{
  const compact=format==='quick'
  const s: State = { ...(compact?{compact:true}:{}),rivalWars:true, mobilization:newMobilization(), contributionXP:true, frontierMap:true, tax:initialTax(), campaign:campaign(true,compact), city:cityState(), realm: realm(), version: 3, research: {completed:[],offers:[],seed:seed>>>0,cycles:0,operationTurn:0}, council: initialCouncil(), personalFocus: 'none', focusLocked: false, councilReports: [], seed: seed >>> 0, explored: [], scout: {tile:CAPITAL,moves:SCOUT_MOVES}, turn: 1, stock: { materials: 240, supplies: 240, data: 0 }, factory: 1, tech: 0, civilians: 180, troops: 20, outposts: [], claims: [], resourceSites: {}, siteRoads: {}, extractors: [], jobs: [], nextId: 1, log: ['A village of 200 survivors. Beyond the watchfires, the world is unknown.'] };
  populate(s);seedExpeditions(s);seedLegacy(s);settleFrontier(s);seedRegions(s);seedResourceSites(s);s.research=initialResearch(s);discover(s); return s;
}
export function scoutBlocked(s: State, id: string, unit=0): string | null {
  const p=pioneer(s,unit)
  if(!p)return 'Unknown Pioneer.'
  const t = tileById(id,s); if(!t) return 'Select a sector within the world.';
  const steps = distance(tileById(p.tile,s)!,t);
  if(steps===0) return 'The Pioneer is already here.';
  if(steps>p.moves) return `Beyond walking range. ${p.moves} hexes remaining this turn.`;
  if(!groundRoutes(s,unit).has(id))return 'No ground route within range.'
  return null;
}
function walkPioneer(s:State,unit:number,path:string[]){
  const p=pioneer(s,unit)!
  p.moves-=path.length
  for(const step of path){p.tile=step;discover(s)}
}
export function moveScout(s:State,id:string,unit=0):State{
  if(s.battle||s.incoming?.length||s.campaign.result||scoutBlocked(s,id,unit))return s
  const n=structuredClone(s),takeover=managed(s,unit)
  walkPioneer(n,unit,groundRoutes(s,unit).get(id)!)
  if(takeover)pioneer(n,unit)!.auto=false
  n.log=[pioneerName(s,unit)+' surveyed sector '+id+'. '+n.explored.length+' of '+world(s).length+' hexes charted.'+(takeover?' Auto off.':''),...n.log].slice(0,30)
  return n
}
export const titles: Record<JobKind, string> = { factory: 'Upgrade workshop', research: 'Research extraction', recruit: 'Train 25 troops', outpost: 'Build checkpoint', extractor: 'Build extractor' };
export function jobTitle(s:State,kind:JobKind,id?:string){
  const resource=kind==='extractor'&&id?tileById(id,s)?.resource:undefined
  return resource?'Build '+improvements[resource].toLowerCase():titles[kind]
}
export function quote(s: State, kind: JobKind, actor?: CouncilRole): { cost: CouncilStock; turns: number } {
  const amounts: Record<JobKind, [number, number, number, number]> = { factory: [plans.workshop.materials + (s.factory - 1) * 90, 0, 0, 2], research: [0, 0, 80 + s.tech * 40, 3], recruit: [40, 60, 0, 2], outpost: [plans.checkpoint.materials, plans.checkpoint.supplies, 0, 2], extractor: [90, 0, 0, 1] };
  let [materials, supplies, data, turns] = amounts[kind];
  const role = kind === 'recruit' ? 'marshal' : kind === 'research' ? 'scholar' : 'steward';
  if (actor === 'steward' && role === actor) materials = Math.ceil(materials * .9);
  if (actor === 'scholar' && kind === 'research') turns = Math.max(1, turns - 1);
  if (!actor && s.personalFocus === role) { materials = Math.ceil(materials * .95); supplies = Math.ceil(supplies * .95); data = Math.ceil(data * .95); }
  const gold=kind==='factory'?plans.workshop.gold:kind==='outpost'?plans.checkpoint.gold:0
  return { cost: { materials, supplies, data,...(gold?{gold}:{}) }, turns };
}

export function income(s: State): Stock {
  const sites=claimIncome(s)
  const rate: Stock = { materials: 10 + s.factory * 20 + sites.materials, supplies: 30 - Math.ceil(s.troops / 10) + sites.supplies, data: 12 + sites.data };
  for (const id of s.extractors) { const t = tileById(id,s)!; if (t.resource && workingSite(s,id)) rate[t.resource] += siteRate(s,id,extractionRate(s)); }
  const learned=(id:string)=>hasTechnology(s,id)
  for(const v of localTowns(s))if(v.status==='Claimed'){
    const output=localEconomy(v.road&&!connected(s,v.road[0])?{...v,road:undefined}:v)
    rate.data+=output.knowledge
    rate.supplies+=output.exports
    rate.materials+=output.materials
  }
  if(capitalHeld(s,2))rate.materials+=24
  if(capitalHeld(s,3))rate.data+=12
  if(capitalHeld(s,4))rate.supplies+=20
  const fieldUnits=deployedUnits(s.realm.armies)
  rate.materials-=equipmentUpkeep(fieldUnits)
  rate.supplies-=fieldUnits+2*Math.max(0,fieldUnits-3)
  rate.supplies+=s.realm.farm*15+(learned('agriculture')?15:0)+(learned('chemistry')?15:0)
  rate.materials+=(learned('metallurgy')?12:0)+(learned('mass-production')?25:0)+s.factory*5*(Number(learned('steam'))+Number(learned('factory-1')))
  rate.data+=(learned('mathematics')?8:0)+(learned('computing')?20:0)
  const city=district(s)
  rate.supplies+=city.food+(built(s,0)?20:0)-city.workers*10-Math.max(0,city.workers-2)*8
  if(restored(s,'Glass Meridian'))rate.data+=10
  rate.data+=city.labKnowledge+city.knowledge+(built(s,2)?12:0)
  rate.materials+=(built(s,1)?10:0)+city.extra.materials
  return rate;
}
// Divide surplus once. A deficit comes entirely out of stores.
export const storedFood=(surplus:number)=>surplus>0?Math.round(surplus/3):surplus
export const growthRate=(s:State,surplus:number)=>adjusted(Math.max(0,surplus-storedFood(surplus))+2*s.realm.farm*Number(hasTechnology(s,'agriculture')),'growth',s.tax.index)
export function checkpointBuilder(s:State,id:string){
 return hasPioneer(s,id)||s.realm.armies.some(a=>a.count>0&&a.tile===id&&a.roster?.includes('sapper'))
}
export function blocked(s: State, kind: JobKind, id?: string, actor?: CouncilRole): string | null {
  const { cost } = quote(s, kind, actor);
  if (s.jobs.length >= (hasTechnology(s,'mass-production')?5:4)) return 'All project crews are occupied.';
  if(kind==='research'&&s.research.active)return 'Research is already underway.';
  if (kind !== 'recruit' && kind !== 'outpost' && kind !== 'extractor' && s.jobs.some(j => j.kind === kind)) return 'This project is already underway.';
  if (kind === 'factory' && s.factory >= 4) return 'Workshop is at maximum level.';
  if (kind === 'factory' && !workshopReady(s)) return 'Complete the Workshop in Ironhaven first.';
  if (kind === 'research' && s.tech >= 3) return 'Extraction research is complete.';
  if (kind === 'recruit' && s.civilians < 25) return 'Requires 25 available civilians.';

  if (kind === 'outpost' || kind === 'extractor') {
    const t = id ? tileById(id,s) : undefined;
    if (!t) return 'Select a map sector first.';
    if (!visibleTiles(s).has(t.id)) return 'Scout this sector before constructing here.';
    if(s.campaign.camps[t.id])return 'Camp sites cannot be settled, even after clearing them.'
    if(s.realm.villages[t.id])return 'A village already occupies this tile.'
    if (rivalLand(s,t) && !influence(s,t)) return 'Capture the rival capital first.';
    if (t.terrain === 'ridge' || t.terrain === 'water') return 'This terrain cannot support construction.';
    if (s.jobs.some(j => j.tile === id)) return 'Construction is already underway here.';
    if (kind === 'outpost') {
      if(!checkpointBuilder(s,t.id))return 'Move the Pioneer or a company with Sappers here to establish a checkpoint.';
      if (id === CAPITAL || s.realm.cities.includes(id!) || s.outposts.includes(id!)) return 'This sector already has a settlement.';
      if (![CAPITAL, ...s.realm.cities, ...s.outposts].some(home => distance(tileById(home,s)!, t) <= (hasTechnology(s,'frontier-charter')?5:home===CAPITAL?2+surveyRadius(s):3))) return 'Connect to a city or completed checkpoint within 3 hexes.';
      if(goldRate({...s,outposts:[...s.outposts,t.id]})<maintenance*s.jobs.filter(j=>j.kind==='outpost').length)return 'Increase gold income to cover checkpoint upkeep.';
    } else {
      if (s.campaign.forces.some(f=>f.patrol&&f.goal===id))return 'Clear the Automata patrol to extract here.';
      if(s.resourceSites[t.id])return 'This site already has a building.'
      if (!t.resource) return 'This sector has no resource deposit.';
      if (!influence(s, t)) return 'Local deposits need controlled land. Look for a neutral site to claim instead.';
      if (forceAt(s,t.id)) return 'Clear the defenders first.';
      if (s.extractors.includes(id!)) return 'This deposit is already developed.';
    }
  }
  if(cost.gold&&s.realm.gold<cost.gold)return 'Requires '+cost.gold+' gold.'
  for (const key of ['materials','supplies','data'] as const) if (s.stock[key] < cost[key]) return `Requires ${cost[key]} ${key}.`;
  return null;
}
export function startJob(s: State, kind: JobKind, tile?: string, actor?: CouncilRole): State {
  if (blocked(s, kind, tile, actor)) return s;
  const next = structuredClone(s), { cost, turns } = quote(s, kind, actor);
  if (!actor) next.focusLocked = true;
  for (const key of ['materials','supplies','data'] as const) next.stock[key] -= cost[key];
  next.realm.gold-=cost.gold??0
  if(kind==='factory'||kind==='outpost')consumeGoal(next,kind==='factory'?'workshop':'checkpoint')
  if (kind === 'recruit') next.civilians -= 25;
  next.jobs.push({ id: next.nextId++, kind, tile, remaining: turns, total: turns, cost });
  next.log = [`${jobTitle(s,kind,tile)} commissioned${tile ? ` at ${tileById(tile,s)!.name || `sector ${tile}`}` : ''}.`, ...next.log].slice(0, 30);
  return next;
}
export function cancelJob(s: State, id: number): State {
  const job = s.jobs.find(j => j.id === id); if (!job) return s;
  const n = structuredClone(s); n.jobs = n.jobs.filter(j => j.id !== id);
  for (const key of ['materials','supplies','data'] as const) n.stock[key] += job.cost[key];
  n.realm.gold+=job.cost.gold??0
  if (job.kind === 'recruit') n.civilians += 25;
  n.log = [`${titles[job.kind]} cancelled. Resources refunded.`, ...n.log].slice(0, 30); return n;
}
// Headless simulations can run uninterrupted. The game requests a decision at every engagement.
export function endTurn(s: State, defense:'ask'|'auto'='ask'): State {
  if(s.campaign.result||s.battle||s.incoming?.length)return s
  const resolution = councilPreview(s);
  const n = resolution.state, rate = income(n), messages: string[] = [];
  n.councilReports = [{turn:s.turn, entries:resolution.plans.map(p => `${leaders[p.role].title}: ${p.status === 'done' ? 'Executed earlier' : p.status === 'ready' ? s.council[p.role].mode === 'automate' ? 'Executed' : 'Advice only' : 'Held'} — ${p.summary}. ${p.reason}${p.status === 'done' || (p.status === 'ready' && s.council[p.role].mode === 'automate') ? ` Spent: ${Object.entries(p.cost).filter(([,v])=>v>0).map(([k,v])=>`${v} ${k}`).join(', ') || 'none'}.` : ''}`)}, ...n.councilReports].slice(0, 8);
  for (const role of councilRoles) { n.council[role].acted = false; n.council[role].completed = undefined; n.council[role].skip = false; n.council[role].spent = emptyStock(); }
  n.focusLocked = false;
  const balance=n.realm.gold+goldRate(n),unpaid=balance<0
  n.realm.gold=Math.max(0,balance)
  n.tax.carry=assessment(n).carry
  train(n,messages)
  messages.push(...recoverTroops(n))
  recoverGuards(n.city)
  settleCapitals(n)
  const towns=localTowns(n)
  for(const v of towns)if(v.status==='Claimed')recoverGuards(v.city)
  n.realm.armies.forEach(a=>refreshMarch(n,a));
  const d=district(n),c=n.city
  c.growth+=growthRate(n,rate.supplies)
  rate.supplies=storedFood(rate.supplies)
  if(c.growth>=d.threshold){
    c.growth-=d.threshold
    n.civilians+=90
    messages.push('Ironhaven grew by 90 villagers. Another crew can work the land.')
  }
  for(const {name,index} of advanceConstruction(c,capitalPlans(n),d.production)){
    messages.push(name+' complete.')
    const lot=c.development.lots[index]
    const benefit=lot?.copyOf===watchtower?'Two fixed towers · '+towerMax(lot.level)+' max HP each':planAt(c,capitalPlans(n),index)[2]
    remember(n,{tile:CAPITAL,title:name+' completed',detail:'Ironhaven · '+benefit})
  }
  for(const v of towns){
    advanceTown(v,messages,!!v.road&&!connected(n,v.road[0]),n.tax.index)
    if(v.status!=='Raided')continue
    v.raidTurns=(v.raidTurns??10)-1
    if(v.raidTurns<=0){
      delete v.raidTurns
      v.status='Neutral'
      if((v.raids??0)>=2){
        const patron=n.campaign.rivals.find(r=>!r.overlord&&!n.realm.cities.includes(r.home))
        if(patron){v.patron=patron.home;v.defense+=10;messages.push(v.name+' sought imperial protection.')}
      }
      messages.push(v.name+' recovered and can be raided again.')
    }
  }
  if(n.campaign.machinery)n.campaign.machinery--
  if(n.campaign.caravan)n.campaign.caravan--
  n.turn++; for(const {p} of pioneers(n))p.moves=pioneerMoves(n);
  for (const key of Object.keys(rate) as Resource[]) n.stock[key] = Math.max(0, n.stock[key] + rate[key]);
  if (n.stock.supplies === 0 && rate.supplies < 0) messages.push('Food shortage · Recruitment is constrained until reserves recover.');
  const extracting=n.jobs.some(j=>j.kind==='research')
  for (const job of n.jobs) {
    job.remaining--;
    if (job.remaining > 0) continue;
    if (job.kind === 'factory') n.factory++;
    if (job.kind === 'research') n.tech++;

    if (job.kind === 'recruit') n.troops += 25;
    if (job.kind === 'outpost') n.outposts.push(job.tile!);
    if (job.kind === 'extractor') n.extractors.push(job.tile!);
    messages.push(`${jobTitle(n,job.kind,job.tile)} complete.`);
  }
  n.jobs = n.jobs.filter(j => j.remaining > 0);
  if(!extracting)advanceResearch(n,messages,rate.data);
  if(n.turn===10&&!hasTechnology(n,'ironsides'))messages.push('Ironsides is now available as a guaranteed research choice.');
  if(defense==='ask')n.incoming=[]
  campaignTurn(n,messages,unpaid)
  if(defense==='ask'&&(n.autoGarrison||n.autoSkirmishes)&&n.incoming?.length){
    const before=n.incoming.length
    const held=safeDefenses(n)
    const resolved=before-(held.incoming?.length??0)
    if(resolved){
      Object.assign(n,held)
      if(!held.incoming)delete n.incoming
      messages.unshift((n.autoSkirmishes?'Automatically repelled ':'Garrison held ')+resolved+' attack'+(resolved===1?'':'s')+' without losing units. See Realm reports.')
    }
  }
  for(const id of n.explored)if(!s.explored.includes(id)&&isRelic(n.campaign.sites[id]))messages.push(n.campaign.sites[id]+' discovered at '+id+'.')
  n.log = [`Turn ${n.turn}: ${messages.join(' ') || 'Production collected. The frontier holds.'}`, ...n.log].slice(0, 30);
  if((n.turn-1)%4===0)expandRivals(n)
  discover(n);
  recordMilestones(n)
  return n;
}
export function serialize(s: State) { return JSON.stringify(s); }
export function deserialize(raw: string): State {
  const s = JSON.parse(raw) as State;
  if (!s || ![2,3].includes(s.version) || !Number.isInteger(s.seed) || s.seed < 0 || s.seed > 4294967295) throw new Error('This save needs a new-world campaign.');
  const migrateSites=!s.resourceSites
  s.resourceSites??={}
  s.claims??=[]
  s.siteRoads??={}
  if (!Object.hasOwn(s, 'council')) { s.council = initialCouncil(); s.personalFocus = 'none'; s.focusLocked = false; s.councilReports = []; }
  // Old battles used surviving crew as HP. Preserve both losses and health fraction.
  for(const u of s.battle?.squads??[]){
    if(u.crew!==undefined)continue
    u.crew=u.hp
    u.hp=Math.max(1,Math.round(maxHP[u.role??'line']*u.crew/squadSize))
    if(u.xp)u.xp=u.xp.slice(0,u.crew)
  }
  if(!s.contributionXP){
    // One old victory earned one level of progress, with Veteran at two wins.
    const convert=(wins:number)=>wins*25
    const honors=(roster:import('./battle').Role[],names:NonNullable<import('./battle').Battle['waitingNames']>)=>
      unitGroups(roster).flatMap(({kind,size})=>{
        const nickname=names[kind]?.shift()
        return Array(size).fill(nickname?{nickname}:null)
      })
    for(const a of s.realm?.armies??[]){
      if(a.experience)a.experience=a.experience.map(convert)
      if(a.squadNames){
        a.honors=honors(companyRoster(a),a.squadNames)
        delete a.squadNames
      }
    }
    if(s.battle?.waitingNames&&s.battle.waiting){
      s.battle.waitingHonors=honors(s.battle.waiting,s.battle.waitingNames)
      delete s.battle.waitingNames
    }
    if(s.battle?.waitingXP)s.battle.waitingXP=s.battle.waitingXP.map(convert)
    for(const u of s.battle?.squads??[])if(u.xp){
      u.xp=u.xp.map(convert)
      if(u.xp.some(x=>x>=25))u.hp++
    }
    s.contributionXP=true
  }
  // Preserve the layout of pre-expansion battles inside the wider grid.
  if(s.battle&&!s.battle.hills){
    const widen=(p:number)=>Math.floor(p/9)*11+p%9+1
    for(const u of s.battle.squads)u.pos=widen(u.pos)
    s.battle.walls=s.battle.walls.map(widen)
    s.battle.cover=s.battle.cover.map(widen)
    s.battle.hills=[];s.battle.troughs=[]
  }
  if(s.compact!==undefined&&(typeof s.compact!=='boolean'||s.compact&&(!s.frontierMap||!s.rivalWars)))throw Error('Invalid world format')
  const factions=empires(s)
  s.campaign??=campaign(!!s.rivalWars,s.compact)
  s.campaign.camps??={}
  if(s.autoSkirmishes!==undefined&&typeof s.autoSkirmishes!=='boolean')throw Error('Invalid skirmish setting')
  if(s.autoGarrison!==undefined&&typeof s.autoGarrison!=='boolean')throw Error('Invalid garrison setting')
  const raid=s.campaign.raid
  if(raid!==undefined&&(!raid||!s.campaign.camps[raid.origin]?.count||typeof raid.goal!=='string'||!tileById(raid.goal,s)||
     ![CAPITAL,...s.campaign.rivals.map(r=>r.home)].includes(raid.owner)||
     !Number.isSafeInteger(raid.departure)||raid.departure<=s.turn||raid.departure>s.turn+3))throw Error('Invalid raid warning')
  loadAutomata(s)
  if(s.campaign.rivals.length!==factions.length)throw Error('Invalid rival list')
  s.campaign.rivals=s.campaign.rivals.map((r,i)=>loadRival(r,factions[i].home))
  for(const r of s.campaign.rivals){
    for(const target of [r.overlord,r.allyTarget])if(target!==undefined&&
      (target===r.home||!s.campaign.rivals.some(x=>x.home===target&&!x.overlord)||s.realm?.cities.includes(target)))throw Error('Invalid empire')
    if(r.allyTarget&&!r.pact||r.siege!==undefined&&(!Number.isInteger(r.siege)||r.siege<0||r.siege>=siegeLimit))throw Error('Invalid war status')
  }
  // Old scouts stored a five-person crew. Keep any damage from a prior intercept.
  for(const f of s.campaign.forces){
    if(f.regroupUntil!==undefined&&(!Number.isSafeInteger(f.regroupUntil)||f.kind!=='Legion'))throw Error('Invalid legion recovery')
    if(f.kind!=='Scout')continue
    f.count=1
    if(f.units?.length)f.units=[{...f.units[0],crew:1}]
    if(s.battle?.force===f.id){
      s.battle.defense=1
      for(const u of s.battle.squads)if(u.enemy){u.crew=1;u.nickname='Scout'}
    }
  }
  for(const k of ['machinery','caravan','cachePoints','traded'] as const){
    s.campaign[k]??=0
    if(!Number.isSafeInteger(s.campaign[k])||s.campaign[k]<0)throw Error('Invalid expedition data')
  }
  // Old victory screens no longer lock a surviving world.
  checkResult(s)
  s.tax??=initialTax()
  const {index,unlock,carry}=s.tax
  if(!Number.isInteger(index)||!policies[index]||!Number.isSafeInteger(unlock)||unlock<1||unlock>s.turn+5||!Number.isInteger(carry)||carry<0||carry>=100)throw Error('Invalid tax policy')
  s.realm ??= realm();
  settleCapitals(s)
  if(typeof s.realm.captured!=='object'||Array.isArray(s.realm.captured)||Object.entries(s.realm.captured).some(([id,city])=>
    !s.realm.cities.includes(id)||!Number.isSafeInteger(city.population)||city.population<0||!Number.isSafeInteger(city.growth)||
    city.growth<0||!Number.isInteger(city.focus)||city.focus<0||city.focus>3))throw Error('Invalid captured city')
  // Discard legacy replacement queues without changing the surviving roster.
  for(const army of s.realm.armies){
    if(army.duty!==undefined&&army.duty!=='guard'&&army.duty!=='defend'&&(typeof army.duty!=='string'||!Object.hasOwn(duties,army.duty)))throw Error('Invalid company assignment')
    Reflect.deleteProperty(army,'casualties')
    Reflect.deleteProperty(army,'supply')
  }
  s.realm.frontier ??= {}
  if(s.nextRegiment===undefined){
    for(const a of s.realm.armies)numberRecruits(s,a)
  }else if(!Number.isSafeInteger(s.nextRegiment)||s.nextRegiment<1)throw Error('Invalid regiment counter')
  if(!s.realm.villages){s.realm.villages={};populate(s)}
  // Retire the village hire pool without touching town specializations or deployed units.
  for(const v of Object.values(s.realm.villages)){
    for(const key of ['specialty','recruits','yard','depot'])Reflect.deleteProperty(v,key)
  }
  const oldOpening=!s.city?.planVersion
  s.city ??= cityState();
  const c=s.city
  c.land ??= {}
  if(Object.entries(c.land).some(([id,v])=>!['farm','graze','fiber'].includes(v)||tileById(id,s)?.resource!=='supplies'))throw Error('Invalid land use')
  c.online ??= []
  if(Array.isArray(c.progress)&&(oldOpening||c.planVersion===2||c.progress.length===5)){
    // Preserve completed buildings and the fraction of each paused project.
    const old=c.progress.length===5?[20,26,22,30,36]:!oldOpening?[18,20,22,30,36,20,22]:[12,14,16,30,36,18,18]
    if(c.progress.length!==old.length||!c.progress.every((v,i)=>Number.isSafeInteger(v)&&v>=0&&v<=old[i]))throw Error('Invalid city progress')
    c.progress=civicPlans.map(([,cost],i)=>i<old.length?Math.floor(c.progress[i]*cost/old[i]):0)
    c.planVersion=3
    c.funded=c.progress.flatMap((v,i)=>v>0||c.active===i?[i]:[])

  }
  c.funded??=[]
  if(!Array.isArray(c.funded)||c.funded.some(i=>!Number.isInteger(i)||!civicPlans[i]))throw Error('Invalid commissions')
  if(oldOpening&&Number.isInteger(s.scout?.moves)&&s.scout.moves>=0&&s.scout.moves<=4){
    s.scout.moves=Math.max(0,pioneerMoves(s)-(4-s.scout.moves))
  }
  if(!Number.isInteger(c.focus)||!priorities[c.focus]||!Number.isInteger(c.active)||c.active < -1||!Array.isArray(c.progress)||c.active>=c.progress.length||!Number.isSafeInteger(c.growth)||c.growth<0)throw Error('Invalid city data')
  const tiles = world(s);
  const integer = (n: unknown, min = 0) => Number.isSafeInteger(n) && (n as number) >= min;
  const validLand=(t:Tile)=>t.terrain!=='water'&&t.terrain!=='ridge'&&
    (!t.rival||s.realm.cities.some(key=>distance(tileById(key,s)!,t)<=1))
  const ids = (a: unknown) => Array.isArray(a) && new Set(a).size===a.length && a.every(id=>{
    const t=typeof id==='string'&&tileById(id,s)
    return t&&validLand(t)
  })
  // Legacy maps used different capital positions and opening terrain. Keep
  // settlements and existing investments ahead of unclaimed points of interest.
  if(!s.rivalWars)for(const id of Object.keys(s.resourceSites)){
    const t=tileById(id,s)
    if(t&&!s.claims.includes(id)&&(t.rival||t.terrain!=='waste'||s.realm.villages[id]||s.campaign.camps[id]))delete s.resourceSites[id]
  }
  if(typeof s.resourceSites!=='object'||Array.isArray(s.resourceSites)||!ids(Object.keys(s.resourceSites))||
    Object.entries(s.resourceSites).some(([id,kind])=>!Object.hasOwn(siteTypes,kind)||tileById(id,s)!.terrain!=='waste'||
      s.realm.villages[id]||s.campaign.camps[id]||s.extractors.includes(id)||tileById(id,s)!.name))throw Error('Invalid resource site')
  if(!ids(s.claims)||s.claims.some(id=>{
    const t=tileById(id,s)!
    return !(s.resourceSites[id]||facility(t)&&c.online.includes(id))||!s.explored.includes(id)||s.realm.frontier[id]||s.realm.villages[id]||s.campaign.camps[id]
  }))throw Error('Invalid resource claim')
  if(!Array.isArray(c.online)||new Set(c.online).size!==c.online.length||!c.online.every(id=>typeof id==='string'&&tileById(id,s)&&facility(tileById(id,s)!)&&installed(s,id)))throw Error('Invalid facility')
  if (!s || ![2,3].includes(s.version) || !integer(s.turn, 1) || !s.stock || !['materials', 'supplies', 'data'].every(k => integer(s.stock[k as Resource])) || !integer(s.factory, 1) || s.factory > 4 || !integer(s.tech) || s.tech > 3 || !integer(s.civilians) || !integer(s.troops) || !integer(s.nextId, 1) || !ids(s.outposts) || s.outposts.includes(CAPITAL) || !ids(s.extractors) || !s.extractors.every(id => tileById(id,s)!.resource && installed(s,id)) || !Array.isArray(s.jobs) || s.jobs.length > 5 || !Array.isArray(s.log) || !s.log.every(x => typeof x === 'string')) throw new Error('This save is incompatible or damaged.');
  if(s.incoming!==undefined&&(!Array.isArray(s.incoming)||!s.incoming.length||
    s.incoming.some(a=>!a||!integer(a.force,1)||!s.campaign.forces.some(f=>f.id===a.force)||!tileById(a.tile,s))||
    new Set(s.incoming.map(a=>a.force)).size!==s.incoming.length))throw Error('Invalid incoming attacks')
  if(s.battle?.defending&&(!s.incoming||s.incoming[0].force!==s.battle.force||s.incoming[0].tile!==s.battle.target||
    s.battle.waitingSources?.length!==s.battle.reserve))throw Error('Invalid defense')
  if(s.saving!==undefined&&(typeof s.saving!=='string'||!Object.hasOwn(plans,s.saving)))throw Error('Invalid savings goal')
  if (!s.jobs.every(j => j && (Object.hasOwn(titles, j.kind)||String(j.kind)==='generator') && integer(j.id, 1) && j.id < s.nextId && integer(j.total, 1) && integer(j.remaining, 1) && j.remaining <= j.total && j.cost && (j.cost.gold===undefined||integer(j.cost.gold)) && ['materials', 'supplies', 'data'].every(k => integer(j.cost[k as Resource])) && (!['outpost', 'extractor'].includes(j.kind) || typeof j.tile === 'string' && tiles.some(t => t.id === j.tile && validLand(t))))) throw new Error('This save contains invalid projects.');
  s.jobs=s.jobs.filter(j=>{
    if(String(j.kind)!=='generator')return true
    s.stock.materials+=j.cost.materials
    s.stock.supplies+=j.cost.supplies
    return false
  })
  if(s.extraPioneers!==undefined&&!Array.isArray(s.extraPioneers))throw Error('Invalid Pioneer roster')
  if(pioneers(s).some(({p})=>!p||!tileById(p.tile,s)||!integer(p.moves)||p.moves>pioneerMoves(s)||
    (p.auto!==undefined&&typeof p.auto!=='boolean')||(p.steward!==undefined&&!validAssignment(s,p.steward)))|| !Array.isArray(s.explored) || s.explored.length > world(s).length || new Set(s.explored).size !== s.explored.length || !s.explored.every(id => typeof id === 'string' && tileById(id,s)) || ![...discoveryRange(s)].every(id=>s.explored.includes(id))) throw new Error('Invalid exploration data.');
  validateSiteRoads(s)
  if(s.council?.steward?.priority==='power')s.council.steward.priority='balanced'
  validateCouncil(s);
  if((s.version as number)===2){migrateResearch(s);s.version=3;}
  migrateCatalog(s);validateResearch(s);Reflect.deleteProperty(s,'generators')
  validateDevelopment(c,civicPlans,capitalPlots)
  for(const v of localTowns(s))if(v.city)validateDevelopment(v.city,townBuildings,townPlots)
  validateMobilization(s)
  seedLegacy(s)
  settleFrontier(s)
  for(const v of Object.values(s.realm.villages))if(v.installation!==undefined&&!Object.hasOwn(installations,v.installation))throw Error('Invalid installation')
  seedRegions(s)
  if(migrateSites)seedResourceSites(s)
  s.campaign.milestones??={}
  if(typeof s.campaign.milestones!=='object'||Array.isArray(s.campaign.milestones)||
     Object.values(s.campaign.milestones).some(t=>!integer(t,1)||t>s.turn))throw Error('Invalid milestones')
  const history=s.legacy!
  if(!Array.isArray(history.events)||!history.events.every(e=>e&&integer(e.turn,1)&&typeof e.title==='string'&&typeof e.detail==='string'&&typeof e.tile==='string'&&tileById(e.tile,s))||
     !history.sites||!Object.entries(history.sites).every(([id,r])=>tileById(id,s)&&r&&isRelic(r.name)&&typeof r.restored==='boolean'&&!s.campaign.sites[id])||
     !history.treaties||!Object.values(history.treaties).every(n=>integer(n)))throw Error('Invalid realm history')
  // Older saves can already have a captured capital or a rival rebuilding.
  for(const {home} of s.campaign.rivals){
    if(((s.compact&&s.realm.cities.length)||exposedUntil(s,home))&&!s.explored.includes(home))s.explored.push(home)
  }
  return s;
}

export type CouncilPlan = { settlement?:string;local?:{index:number,plot:number,action:'build'|'upgrade'};command?:CommandOrder; researchId?:string; civic?:number; market?:boolean; town?:TownWork; role: CouncilRole; status: 'ready' | 'held' | 'done'; summary: string; reason: string; cost: CouncilStock; kind?: JobKind; tile?: string; flight?: string; journeys?:{unit:number,path:string[]}[] };
export function setCouncilOrder(s: State, role: CouncilRole, patch: Partial<Pick<CouncilOrder,'focusTown'|'company'|'autoCombat'|'mode'|'priority'|'budget'|'reserve'|'skip'>>): State {
  const n = structuredClone(s),previous=n.council.marshal
  if(role==='marshal'&&patch.priority&&previous.company&&['defend','recover'].includes(previous.priority)&&!['defend','recover'].includes(patch.priority)){
    const a=n.realm.armies.find(u=>u.id===previous.company)
    if(a)a.duty=armyDuty(n,a)
    delete previous.company
    delete previous.autoCombat
  }
  n.council[role] = {...n.council[role],...patch}; validateCouncil(n); return n;
}
export function setPersonalFocus(s: State, focus: State['personalFocus']): State {
  if(s.focusLocked) return s;
  if(focus!=='none'&&!councilRoles.includes(focus)) return s;
  return {...s,personalFocus:focus};
}
function validateCouncil(s: State) {
  const steward=s.council?.steward
  for(const id of [steward?.focusTown,steward?.lastTown]){
    if(id!==undefined&&(typeof id!=='string'||!tileById(id,s)))throw Error('Invalid Steward town.')
  }
  const stock=(v: CouncilStock)=>v && (v.gold===undefined||Number.isSafeInteger(v.gold)&&v.gold>=0&&v.gold<=1000000) && ['materials','supplies','data'].every(k=>Number.isSafeInteger(v[k as Resource])&&v[k as Resource]>=0&&v[k as Resource]<=1000000);
  if(!s.council||!councilRoles.every(role=>{const c=s.council[role];return c&&(c.company===undefined||Number.isSafeInteger(c.company)&&c.company>0)&&(c.autoCombat===undefined||typeof c.autoCombat==='boolean')&&['off','advise','automate'].includes(c.mode)&&Object.hasOwn(leaders[role].priorities,c.priority)&&stock(c.budget)&&stock(c.reserve)&&stock(c.spent)&&typeof c.acted==='boolean'&&typeof c.skip==='boolean'&&(c.completed===undefined||typeof c.completed==='string');}) || !['none',...councilRoles].includes(s.personalFocus)||typeof s.focusLocked!=='boolean'||!Array.isArray(s.councilReports)||s.councilReports.length>8||!s.councilReports.every(r=>r&&Number.isSafeInteger(r.turn)&&r.turn>=1&&Array.isArray(r.entries)&&r.entries.length<=20&&r.entries.every(e=>typeof e==='string'))) throw new Error('Invalid council orders.');
}
export function allowance(s: State, role: CouncilRole, cost: CouncilStock): string | null {
  const c=s.council[role];
  const goal=target(s),funds=balance(s)
  if(goal&&resources.some(k=>(cost[k]??0)>0&&funds[k]-(cost[k]??0)<goal[k]))return 'Saving for '+goal.name+' in the Treasury.'
  if(cost.gold){
    if((c.spent.gold??0)+cost.gold>(c.budget.gold??80))return 'Gold spending exceeds the turn cap.'
    if(s.realm.gold-cost.gold<(c.reserve.gold??40))return 'Preserving the gold reserve.'
  }
  for(const k of ['materials','supplies','data'] as Resource[]) {
    if(!cost[k])continue
    if(c.spent[k]+cost[k]>c.budget[k]) return `${k} spending would exceed this turn's allowance.`;
    if(s.stock[k]-cost[k]<c.reserve[k]) return `Preserving at least ${c.reserve[k]} ${k}.`;
  }
  return null;
}
// Rank reachable routes by unexplored area.
function scoutDestination(s:State,priority:string,unit:number){
  const from=tileById(pioneer(s,unit)!.tile,s)!, known=new Set(s.explored);
  let best:string[]|undefined, bestScore=-Infinity;
  for(const [id,path] of groundRoutes(s,unit)){
    const t=tileById(id,s)!,steps=path.length
    if(!steps||hasPioneer(s,id))continue
    let fresh=0;
    for(let dq=-2;dq<=2;dq++)for(let dr=-2;dr<=2;dr++){const q=t.q+dq,r=t.r+dr;if(onMap(s,q,r)&&distance(t,{q,r})<=2&&!known.has(`${q},${r}`))fresh++;}
    const direction=priority==='east'?t.q-from.q:priority==='west'?from.q-t.q:priority==='north'?from.r-t.r:priority==='south'?t.r-from.r:0;
    if(priority!=='nearby'&&direction<0)continue;
    const score=fresh*10+direction*3-steps;
    if(fresh>0&&score>bestScore){best=path;bestScore=score;}
  }
  return best;
}
function pioneerPlan(s:State,projected:State):CouncilPlan{
  const role='marshal',c=s.council.marshal
  const held=(summary:string,reason:string):CouncilPlan=>({role,status:'held',summary,reason,cost:emptyStock()})
  const roster=pioneers(s).filter(({p})=>!p.steward)
  if(roster.every(({p})=>!p.moves))return held('Pioneers awaiting next turn','You already used their remaining walking range.')
  const eligible=roster.filter(({unit,p})=>p.moves&&assigned(s,unit)&&p.moves===pioneerMoves(s))
  if(!eligible.length)return held(roster.some(({p})=>p.moves<pioneerMoves(s))?'Pioneer moved manually':'No Pioneers assigned','Assign a Pioneer in Council to resume automatic scouting.')
  // Plan in sequence so later routes account for ground the first Pioneer reveals.
  // Rotate the first assignment to share a limited food allowance across turns.
  const journeys:NonNullable<CouncilPlan['journeys']>=[]
  const cost=emptyStock()
  let limit:string|null=null
  for(let i=0;i<eligible.length;i++){
    const {unit}=eligible[(s.turn-1+i)%eligible.length]
    limit=allowance(s,role,{...cost,supplies:cost.supplies+4})
    if(limit)break
    const path=scoutDestination(projected,c.priority,unit)
    if(!path)continue
    walkPioneer(projected,unit,path)
    journeys.push({unit,path})
    cost.supplies+=4
  }
  if(!journeys.length)return limit?held('Journey held',limit):held('No safe unexplored route','Change direction or take manual control. Known rival territory is avoided.')
  const summary=journeys.map(({unit,path})=>pioneerName(s,unit)+' → '+path.at(-1)).join(' · ')
  return {role,status:'ready',summary,reason:limit??'Pathfinder uses 4 food per journey.',cost,flight:journeys[0].path.at(-1),journeys}
}

// Resolve on a copy in order. Later companies see earlier discoveries, combat
// results and recruitment. The same result drives the preview and turn end.
type Prepared={plan:CouncilPlan,projected?:State}
function marshalOrders(s:State):Prepared{
  const role='marshal'
  let projected=structuredClone(s)
  const parts:CouncilPlan[]=[]
  let cost:CouncilStock=emptyStock()
  const scout=scouting(s)&&pioneers(s).some(({p})=>!p.steward)?pioneerPlan(s,projected):undefined
  if(scout){
    parts.push(scout)
    cost=scout.cost
    projected.stock.supplies-=cost.supplies
  }
  const assigned=s.realm.armies.filter(a=>armyDuty(s,a))
  for(const {id} of assigned){
    const a=projected.realm.armies.find(u=>u.id===id)
    if(!a)continue
    const plan=commandPlan(projected,a)
    if(!plan.command){parts.push(plan);continue}
    const combined={gold:(cost.gold??0)+(plan.cost.gold??0),materials:cost.materials+plan.cost.materials,
      supplies:cost.supplies+plan.cost.supplies,data:cost.data+plan.cost.data}
    const limit=allowance(s,role,combined)
    const next=limit?projected:executeCommand(projected,plan.command)
    if(next===projected){
      parts.push({role,status:'held',summary:'Company '+id+' held',reason:limit??'Order unavailable.',cost:emptyStock()})
      continue
    }
    parts.push(plan)
    projected=next
    cost=combined
  }
  if(!parts.length)return {plan:{role,status:'held',summary:'No company assigned',reason:'Choose a company in Council.',cost}}
  if(parts.length===1)return {plan:parts[0],projected}
  const ready=parts.filter(p=>p.status==='ready')
  const summary=ready.length?ready.map(p=>p.summary).join(' · '):'All assignments held'
  return {projected,plan:{role,summary,cost,status:ready.length?'ready':'held',journeys:scout?.journeys,flight:scout?.flight,
    reason:parts.map(p=>p.status==='held'?p.summary+' · '+p.reason:p.reason).join(' ')}}
}
// Development gets first use of the Steward's allowance. All journeys and
// purchases then share what remains, including the player's Treasury reserve.
function stewardOrders(s:State):Prepared{
  const role='steward',project=developmentPlan(s,()=>civicPlan(s,role))
  const roster=pioneers(s).filter(({p,unit})=>p.steward&&assigned(s,unit))
  if(!roster.length)return {plan:project}
  if(s.battle||s.incoming?.length||s.campaign.result)return {plan:{role,status:'held',summary:'Orders paused',reason:'Finish the encounter first.',cost:emptyStock()}}
  let projected=project.status==='ready'?applyProject(s,project):s
  const applied=projected!==s
  if(!applied)projected=structuredClone(s)
  let cost:CouncilStock=applied?{...project.cost}:emptyStock()
  const actions=applied?[project.summary]:[]
  const notes=s.council.steward.priority==='pioneers'?[]:[project.reason]
  const journeys:NonNullable<CouncilPlan['journeys']>=[]
  const reserved=new Set<string>()
  for(let i=0;i<roster.length;i++){
    const {unit}=roster[(s.turn-1+i)%roster.length]
    const p=pioneer(projected,unit)!,name=pioneerName(s,unit)
    if(p.moves!==pioneerMoves(s)){notes.push(name+' already moved.');continue}
    const route=stewardRoute(projected,p,p.steward!,reserved)
    if(!route){notes.push(name+' found no reachable targets. Widen the search or change the filters.');continue}
    const {path,target}=route
    const destination=path.at(-1)??p.tile
    const buying=target===destination
    const combined={...cost,supplies:cost.supplies+(path.length?4:0),gold:(cost.gold??0)+(buying?claimPrice:0)}
    const reason=allowance(s,role,combined)
    if(reason){notes.push(name+' held. '+reason);continue}
    if(path.length){
      walkPioneer(projected,unit,path)
      projected.stock.supplies-=4
      journeys.push({unit,path})
    }
    if(target)reserved.add(target)
    if(buying){
      const claimed=claimSite(projected,target)
      if(claimed===projected){
        notes.push(name+' could not claim '+target+'.')
        if(path.length){actions.push(name+' → '+destination);cost.supplies=combined.supplies}
        continue
      }
      projected=claimed
    }
    const site=target&&siteTypes[s.resourceSites[target]].name
    actions.push(name+(buying?' claims '+site:target?' heads toward '+site:' explores')+' → '+destination)
    cost=combined
  }
  return {projected,plan:{role,cost,journeys,settlement:applied?project.settlement:undefined,status:actions.length?'ready':'held',
    summary:actions.join(' · ')||'Steward orders held',reason:notes.join(' ')||'Pioneers work within their assigned search areas.'}}
}

function prepareOrder(s: State,role: CouncilRole):Prepared{
  const c=s.council[role]
  const held=(summary:string,reason:string):Prepared=>({plan:{role,status:'held',summary,reason,cost:emptyStock()}})
  if(c.acted)return {plan:{role,summary:c.completed||'Order carried out',reason:'Executed earlier this turn.',status:'done',cost:{...c.spent}}}
  if(c.mode==='off')return held('Off','Direct player control.')
  if(c.skip)return held('Skipped this turn','Your override takes priority.')
  return role==='marshal'?marshalOrders(s):role==='steward'?stewardOrders(s):{plan:civicPlan(s,role)}
}
export function councilPlan(s:State,role:CouncilRole){
  return prepareOrder(s,role).plan
}
function civicPlan(s:State,role:'steward'|'scholar'):CouncilPlan{
  const c=s.council[role]
  const held=(summary:string,reason:string):CouncilPlan=>({role,status:'held',summary,reason,cost:emptyStock()})
  if(role==='steward'){
    const civic=c.priority==='gold'?(hasCivic(s,4)?4:5):c.priority==='supplies'?0:c.priority==='materials'?1:undefined
    if(civic!==undefined&&s.city.active===-1&&availableBuildings(s).includes(civic)){
      const [name,total,benefit]=capitalPlans(s)[civic]
      const cost={...emptyStock(),materials:civicCost(s,civic)},limit=allowance(s,role,cost)
      if(limit)return held(name+' needs '+cost.materials+' materials',limit)
      return {role,status:'ready',civic,summary:'Start '+name,reason:benefit+'. Uses '+(total-s.city.progress[civic])+' city production.',cost}
    }
    if(c.priority==='gold'){
      if(civic!==undefined&&!hasCivic(s,civic))return held(s.city.active===civic?capitalPlans(s)[civic][0]+' underway':'Waiting for idle production',capitalPlans(s)[civic][2]+'. Current production stays in place.')
      if(!s.realm.market&&hasTechnology(s,'steam')){
        if((c.budget.gold??80)<80)return held('Market needs 80 gold','Raise the gold turn cap to 80.')
        const keep=c.reserve.gold??40
        if(s.realm.gold<80+keep)return held('Saving for the Market','Need '+(80+keep)+' gold to keep '+keep+' in reserve.')
        const limit=allowance(s,role,{...emptyStock(),gold:80})
        if(limit)return held('Market held',limit)
        return {role,status:'ready',market:true,summary:'Build Market',reason:'+8 gold per turn.',cost:{...emptyStock(),gold:80}}
      }
      return s.realm.market?held('Gold buildings complete','Trade buildings and the Market are operating.'):held('Market locked','Research Steam power under Industry to unlock +8 gold per turn.')
    }
  }
  if(role==='steward'&&c.priority==='balanced'&&s.city.active===-1&&s.turn>1){
    const order=goldRate(s)<6?[5,4,0,1,2,3,6]:income(s).supplies<20?[0,1,5,2,3,4,6]:[1,5,0,2,4,6,3]
    const civic=order.find(i=>availableBuildings(s).includes(i)&&!allowance(s,role,{...emptyStock(),materials:civicCost(s,i)}))
    if(civic!==undefined)return {role,status:'ready',civic,summary:'Start '+capitalPlans(s)[civic][0],reason:capitalPlans(s)[civic][2],cost:{...emptyStock(),materials:civicCost(s,civic)}}
  }
  if(role==='scholar'&&c.priority==='conserve')return held('Conserving knowledge','Research spending is paused by your priority.');
  if(role==='scholar'&&c.priority!=='extraction'){
    const priority=(id:string)=>Number(id===nextProject(s.research))*3+Number(technology(id)!.discipline===c.priority)*4+Number(!!localOpportunity(s,id))+Number(technology(id)!.kind==='breakthrough')*2
    const choices=researchChoices(s).sort((a,b)=>priority(b)-priority(a))
    let reason='No discoveries available.'
    for(const id of choices){
      const cost=emptyStock()
      reason=researchBlocked(s,id,role)||''
      if(!reason)return {role,status:'ready',researchId:id,summary:'Research '+technology(id)!.name,reason:localOpportunity(s,id)||technology(id)!.unlock,cost}
    }
    return held('Research held',reason)
  }
  const candidates:{kind:JobKind;tile?:string;reason:string}[]=[];
  if(role==='scholar')candidates.push({kind:'research',reason:'Improve every extractor. Archive specialist reduces research by one turn.'});
  else {
    const target:Resource=c.priority==='supplies'||(c.priority==='balanced'&&income(s).supplies<30)?'supplies':'materials'
    const visible=visibleTiles(s)
    for(const t of world(s)){
      if(c.focusTown===CAPITAL&&distance(t,tileById(CAPITAL,s)!)>surveyRadius(s))continue
      if(!visible.has(t.id)||s.resourceSites[t.id]||t.resource!==target||!influence(s,t)||s.extractors.includes(t.id)||s.jobs.some(j=>j.tile===t.id))continue
      if(s.realm.villages[t.id]||t.terrain==='water'||t.terrain==='ridge'||(facility(t)&&!s.city.online.includes(t.id)))continue
      candidates.push({kind:'extractor',tile:t.id,reason:'+'+siteRate(s,t.id,extractionRate(s))+' '+(target==='supplies'?'food':'materials')+' per turn.'})
    }
    if(target==='materials')candidates.push({kind:'factory',reason:'+20 materials per turn.'})
    else if(!candidates.length)return held('No food deposit available','Scout or claim a food deposit, or improve farmland in Economy.')
  }
  let lastReason='No eligible project matches this priority.'

  for(const candidate of candidates){
    const cost=quote(s,candidate.kind,role).cost
    const reason=blocked(s,candidate.kind,candidate.tile,role)||allowance(s,role,cost)
    if(reason){

      lastReason=reason
      continue
    }
    return {role,status:'ready',summary:jobTitle(s,candidate.kind,candidate.tile)+(candidate.tile?' at '+candidate.tile:''),reason:candidate.reason,cost,kind:candidate.kind,tile:candidate.tile}
  }

  return held('Waiting for an eligible project',lastReason);
}
function applyProject(s:State,p:CouncilPlan){
  if(p.researchId)return startDiscovery(s,p.researchId,p.role)
  if(p.civic!==undefined)return startBuilding(s,p.civic)
  if(p.market){const n=structuredClone(s);n.realm.gold-=80;n.realm.market=true;return n}
  if(p.local&&p.settlement)return develop(s,p.settlement,p.local.index,p.local.action,p.local.plot)
  if(p.town&&p.tile)return buildTown(s,p.tile,p.town,true)
  if(p.kind)return startJob(s,p.kind,p.tile,p.role)
  return s
}
function enact(s: State, {plan:p,projected}: Prepared): State {
  if(p.status!=='ready')return s
  const n=projected??applyProject(s,p)
  if(n===s)return s
  if(p.settlement)n.council.steward.lastTown=p.settlement
  if(p.cost.gold)n.council[p.role].spent.gold=(n.council[p.role].spent.gold??0)+p.cost.gold
  n.council[p.role].acted=true;
  n.council[p.role].completed=p.summary;
  for(const k of ['materials','supplies','data'] as Resource[])n.council[p.role].spent[k]+=p.cost[k];
  n.log=[`${leaders[p.role].name}: ${p.summary}. ${p.reason}`,...n.log].slice(0,30);
  return n;
}
export function councilPreview(s: State): {state: State; plans: CouncilPlan[]} {
  let state=structuredClone(s);const plans:CouncilPlan[]=[];
  for(const role of councilRoles){const p=prepareOrder(state,role);plans.push(p.plan);if(s.council[role].mode==='automate')state=enact(state,p);}
  return {state,plans};
}
export function approveAdvice(s: State, role: CouncilRole): State {
  if(s.council[role].mode!=='advise')return s;
  return enact(s,prepareOrder(s,role));
}

export const civicPlans = [
  ['Granary', 18, '+20 food each turn for faster growth'],
  ['Workshop', 20, '+4 production and +10 materials each turn'],
  ['Archive', 56, '+12 knowledge each turn for research'],
  ['Survey office', 72, '+1 territory ring and Pioneer move per turn for the first two offices'],
  ['Exchange', 80, '+10 gold each turn'],
  ['Trading Post', 20, '+5 gold each turn'],
  ['Barracks', 54, '+1 training per turn. The 20% recruitment discount applies once.'],
] as const
export const cityPlans=catalog(civicPlans)
// Slot 4 remains valid for Exchanges in older saves. Slot 5 keeps each
// post's original construction cost and progress, even after conversion.
const upgradedPlans=cityPlans.map(plan=>plan[0]==='Trading Post'
  ? ['Exchange',plan[1],'+10 gold each turn'] as const : plan)
export const exchangesOpen=(s:State)=>hasTechnology(s,'commerce')||hasCivic(s,4)
export const capitalPlans=(s:State)=>exchangesOpen(s)?upgradedPlans:cityPlans
export const buildingPaths=[[0,6],[1,2,3],[5]]
export const hasCivic=(s:State,i:number)=>buildingCount(s.city,civicPlans,i)>0
// The player may repeat any unlocked recipe. Automated orders still prioritize
// missing buildings and never fill the remaining plots with duplicates.
export function unlockedBuildings(s:State){
  return buildingPaths.flatMap(path=>path.filter((i,j)=>j===0||hasCivic(s,path[j-1])||
    hasCivic(s,i)||s.city.progress[i]>0||s.city.active===i))
}
export function availableBuildings(s:State):number[]{
  const layout=plotLayout(s.city,capitalPlots)
  return unlockedBuildings(s).filter(i=>!(i===5&&hasCivic(s,4))&&!hasCivic(s,i)&&(layout.includes(-1)||layout.includes(i)))
}
export const buildingMaterials=[0,0,140,200,180,0,135]
export function civicCost(s:State,index:number,plot?:number){
  if(plot!==undefined&&plotLayout(s.city,capitalPlots)[plot]!==index)return buildingMaterials[index]
  return s.city.funded.includes(index)||s.city.progress[index]>0?0:buildingMaterials[index]
}
export function startBuilding(s:State,index:number,plot?:number){
  const resume=index===4&&s.city.progress[4]>0&&!built(s,4)&&(plot===undefined||plotLayout(s.city,capitalPlots)[plot]===4)
  if(s.battle||s.campaign.result||(!resume&&!unlockedBuildings(s).includes(index)))return s
  const materials=civicCost(s,index,plot)
  if(materials>s.stock.materials)return s
  const n=structuredClone(s)
  const i=reservePlot(n.city,capitalPlots,index,civicPlans.length,plot)
  if(i===undefined||built(n,i)||buildQueue(n.city).includes(i))return s
  if(materials){
    if(i===index)n.city.funded.push(i)
    n.stock.materials-=materials
  }
  queueBuilding(n.city,i)
  return n
}
export const workshopReady=(s:State)=>hasCivic(s,1)||s.factory>1
export const priorities=['Growth','Construction','Discovery'] as const
function cityState(){
  return {development:emptyDevelopment(),planVersion:3,funded:[] as number[],land:{} as Record<string,Cultivation>,online:[] as string[],growth:0, focus:0, active:-1, progress:civicPlans.map(()=>0)}
}
export function built(s:State,i:number){
  return levelAt(s.city,cityPlans,i)>0
}
export function district(s:State){
  const home=tileById(CAPITAL,s)!
  // All controlled plots are in local range. Avoid sorting the entire explored world.
  const plots=Array.from(discoveryRange(s),id=>tileById(id,s)!).sort((a,b)=>a.r-b.r||a.q-b.q).filter(t=>t.id!==CAPITAL&&!s.realm.villages[t.id]&&!s.resourceSites[t.id]&&t.terrain!=='water'&&influence(s,t)).map(t=>{
    const crop=landscape(t)?harvest(t,s.city.land[t.id]):undefined
    const food=crop?crop.food:t.terrain==='waste'?5:0
    const production=crop?crop.production:t.resource==='materials'||t.terrain==='ridge'?4:1
    const knowledge=t.resource==='data'?9:t.terrain==='ruins'?4:0
    return {t,food,production,knowledge,score:[food,production,knowledge][s.city.focus]}
  })
  plots.sort((a,b)=>b.score-a.score||distance(home,a.t)-distance(home,b.t))
  const workers=Math.floor(s.civilians/90)
  const extra=output(s.city,capitalPlans(s),workers,hasTechnology(s,'automation'))
  const worked=plots.slice(0,workers-extra.staff.length)
  const online=s.city.online.filter(id=>workingSite(s,id))
  let labs=0,labKnowledge=0,foundryProduction=0
  for(const id of online){
    const kind=facility(tileById(id,s)!)!
    const amount=siteRate(s,id,facilityRates[kind])
    if(kind==='Laboratory'){labs++;labKnowledge+=amount}
    else foundryProduction+=amount
  }
  const foundries=online.length-labs
  const base=1+populationWork(s.civilians)+extra.production+(hasTechnology(s,'modular')?3:0)+(hasTechnology(s,'steam')?extra.workshopCrews*2:0)+(restored(s,'Titan Works')?5:0)+foundryProduction+(built(s,1)?4:0)+worked.reduce((v,p)=>v+p.production,0)
  const normalProduction=adjusted(base,'production',s.tax.index)
  const production=s.campaign.machinery?adjusted(base+5,'production',s.tax.index):normalProduction
  const food=extra.food+worked.reduce((v,p)=>v+p.food,0)
  const knowledge=extra.knowledge+worked.reduce((v,p)=>v+p.knowledge,0)
  return {extra,labs,foundries,labKnowledge,foundryProduction,workers,worked,production,normalProduction,food,knowledge,threshold:120+workers*60}
}

export const facilities={
  Laboratory:{cost:plans.lab.gold,materials:plans.lab.materials,benefit:'+15 knowledge per turn'},
  Foundry:{cost:plans.foundry.gold,materials:plans.foundry.materials,benefit:'+5 city production and faster cavalry and artillery training'}
}
export function facility(t:Tile){
  if(t.terrain!=='ruins')return
  if(distance(t,{q:25,r:25})===2)return 'Foundry'
  return t.resource==='data'||(t.resource!=='materials'&&(t.q+t.r)%2===0)?'Laboratory':'Foundry'
}
export function restartReason(s:State,id:string){
  const t=tileById(id,s),kind=t&&facility(t)
  if(!t||!kind||!s.explored.includes(id))return 'No known facility'
  if(s.city.online.includes(id))return 'Online'
  if(!influence(s,t)&&(rivalLand(s,t)||!checkpointBuilder(s,id)))return 'Bring a Pioneer or a company with Sappers here to claim and restart this facility.'
  if(s.battle||s.incoming?.length||s.campaign.result||s.realm.villages[id])return 'Unavailable'
  if(forceAt(s,id)||s.campaign.camps[id]||s.campaign.forces.some(f=>f.patrol&&f.goal===id))return 'Clear the defenders first.'
  if(kind==='Laboratory'&&!hasTechnology(s,'mathematics'))return 'Requires Ancient Data Recovery to restart laboratories.'
  if(s.stock.materials<facilities[kind].materials)return 'Save more materials to restart.'
  if(s.realm.gold<facilities[kind].cost)return 'Save more gold to restart.'
  return null
}
export function restart(s:State,id:string){
  if(restartReason(s,id))return s
  const n=structuredClone(s),kind=facility(tileById(id,s)!)!
  n.realm.gold-=facilities[kind].cost
  n.stock.materials-=facilities[kind].materials
  consumeGoal(n,kind==='Foundry'?'foundry':'lab')
  if(!influence(s,tileById(id,s)!))n.claims.push(id)
  n.city.online.push(id)
  if(kind==='Laboratory'){
    const find=recoverBlueprint(n,'lab')
    if(find)n.log=['Laboratory online'+find,...n.log].slice(0,30)
  }
  return n
}

export function canWalk(s:State,t:Tile){
  return !forceAt(s,t.id)&&(t.terrain!=='water'||hasTechnology(s,'bridges'))&&(!rivalLand(s,t)||influence(s,t))
}
export const hexSteps=[[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]
export function groundRoutes(s:State,unit=0){
  const p=pioneer(s,unit),routes=new Map<string,string[]>()
  if(!p)return routes
  routes.set(p.tile,[])
  for(const [id,path] of routes){
    if(path.length>=p.moves)continue
    const {q,r}=tileById(id,s)!
    for(const [x,y] of hexSteps){
      const key=`${q+x},${r+y}`,t=tileById(key,s)
      if(!t||routes.has(key)||!canWalk(s,t))continue
      routes.set(key,[...path,key])
    }
  }
  return routes
}

export const maintenance=4
export type Cultivation='farm'|'graze'|'fiber'
export function landscape(t:Tile){
  if(t.resource!=='supplies')return
  const ring=distance(t,{q:25,r:25})
  if(ring===1)return 'Forest'
  if(ring===2)return 'Plains'
  return (t.q*31+t.r*13)%7<3?'Forest':'Plains'
}
export function harvest(t:Tile,use?:Cultivation){
  const forest=landscape(t)==='Forest'
  if(use==='fiber')return {name:forest?'Hemp terraces':'Flax fields',food:forest?14:10,production:forest?5:6}
  if(use==='farm')return {name:forest?'Orchard · fruit':'Fields · grain',food:forest?30:20,production:1}
  if(use==='graze')return {name:forest?'Woodland pigs':'Pasture · cattle',food:forest?18:27,production:3}
  return {name:'Foraging',food:16,production:1}
}
export function cultivate(s:State,id:string,use:Cultivation){
 const t=tileById(id,s)
 if(!t||s.resourceSites[id]||!landscape(t)||!influence(s,t)||!s.explored.includes(id)||use==='fiber'&&!hasTechnology(s,'agriculture'))return s
 const n=structuredClone(s)
 n.city.land[id]=use
 return n
}

// Rival borders advance from their own connected land. Neutral villages never enter this list.
function expandRivals(s:State){
 const protectedRoads=new Set(roads(s).flat())
 const tiles=world(s)
 for(const home of tiles.filter(t=>t.rival&&t.name&&!s.realm.cities.includes(t.id))){
   if(s.campaign.rivals.find(r=>r.home===home.id)?.overlord)continue
   const border=tiles.filter(t=>distance(t,home)<=1||s.realm.frontier[t.id]===home.id)
   const options=new Set<Tile>()
   for(const {q,r} of border){
     for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]){
       const t=tileById(`${q+x},${r+y}`,s)
       if(!t||s.campaign.camps[t.id]||protectedRoads.has(t.id)||t.terrain==='water'||rivalLand(s,t)||s.realm.villages[t.id]||influence(s,t))continue
       if(s.jobs.some(j=>j.tile===t.id)||hasPioneer(s,t.id)||s.realm.armies.some(a=>a.tile===t.id))continue
       options.add(t)
     }
   }
   const tile=[...options].sort((a,b)=>frontierPriority(home.id,deposit(b,s))-frontierPriority(home.id,deposit(a,s))||distance(a,home)-distance(b,home))[0]
   if(!tile)continue
   s.realm.frontier[tile.id]=home.id
   if(s.explored.includes(tile.id)){
     const resource=deposit(tile,s)
     const detail=home.name+' expanded to '+tile.id+(resource?' · '+(resource==='data'?'knowledge':resource==='supplies'?'food':resource)+' · '+depositBonus[resource]:'')
     s.campaign.reports=['T'+s.turn+' · '+detail,...s.campaign.reports].slice(0,24)
     remember(s,{tile:tile.id,title:home.name+' expanded',detail,rival:home.id})
   }
 }
}
