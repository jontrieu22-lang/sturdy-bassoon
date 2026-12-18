import {describe,it,expect} from 'vitest';
import {storedFood,civicPlans,income,initialState,initialCouncil,councilPlan,councilPreview,setCouncilOrder,setPersonalFocus,approveAdvice,endTurn,quote,startJob,moveScout,deserialize,serialize,world,influence,type State,type CouncilRole} from '../src/game';
const enabled=(role:CouncilRole,mode:'advise'|'automate'='automate')=>setCouncilOrder(initialState(42),role,{mode});
describe('council control and forecasting',()=>{
 it('defaults to direct control and preserves old world saves',()=>{const s=initialState(42);expect(s.council).toEqual(initialCouncil());const old=JSON.parse(serialize(s));delete old.council;delete old.personalFocus;delete old.focusLocked;delete old.councilReports;const restored=deserialize(JSON.stringify(old));expect(restored).toEqual(s);});
 it('advice previews are pure and never spend on turn end',()=>{const s=enabled('steward','advise'),before=serialize(s);expect(councilPlan(s,'steward').status).toBe('ready');expect(councilPreview(s).state.stock).toEqual(s.stock);expect(serialize(s)).toBe(before);const n=endTurn(s);expect(n.stock.materials).toBe(270);expect(n.extractors).toHaveLength(0);expect(n.councilReports[0].entries.join(' ')).toMatch(/Advice only/);});
 it('approved advice executes only once per turn and uses the leader perk',()=>{const s=enabled('steward','advise'),n=approveAdvice(s,'steward');expect(n.stock.materials).toBe(159);expect(n.council.steward.spent.materials).toBe(81);expect(approveAdvice(n,'steward')).toBe(n);expect(endTurn(n).council.steward.acted).toBe(false);});
 it('preview and execution share resource accounting across all leaders',()=>{let s=initialState(42);s.stock.data=90;for(const r of ['marshal','steward','scholar'] as CouncilRole[])s=setCouncilOrder(s,r,{mode:'automate'});const preview=councilPreview(s);expect(preview.plans.every(p=>p.status==='ready')).toBe(true);const n=endTurn(s);expect(n.stock.materials).toBe(preview.state.stock.materials+30);expect(n.stock.supplies).toBe(preview.state.stock.supplies+storedFood(income(preview.state).supplies));expect(n.stock.data).toBe(preview.state.stock.data+income(preview.state).data);expect(n.scout.tile).toBe(preview.state.scout.tile);expect(n.scout.moves).toBe(2);expect(n.councilReports[0].entries.filter(e=>e.includes('Executed'))).toHaveLength(3);});
 it('skip overrides automation for one turn only',()=>{const s=setCouncilOrder(enabled('marshal'),'marshal',{skip:true}),n=endTurn(s);expect(n.scout.tile).toBe(s.scout.tile);expect(n.council.marshal.skip).toBe(false);expect(endTurn(n).scout.tile).not.toBe(s.scout.tile);});
 it('rechecks advice after the player changes the resource balance',()=>{const s=enabled('scholar','advise');s.stock.data=0;s.council.scholar.priority='extraction';expect(approveAdvice(s,'scholar')).toBe(s);});
});
describe('budgets and restrictions',()=>{
 it('blocks plans above the exact per-resource cap',()=>{const s=setCouncilOrder(enabled('steward'),'steward',{budget:{materials:80,supplies:100,data:100}});expect(councilPlan(s,'steward').status).toBe('held');const n=endTurn(s);expect(n.extractors).toHaveLength(0);});
 it('protects the knowledge reserve for extraction',()=>{let s=enabled('steward');s.stock.data=85;s=setCouncilOrder(s,'scholar',{mode:'automate',priority:'extraction',reserve:{materials:200,supplies:100,data:10}});const preview=councilPreview(s);expect(preview.plans.find(p=>p.role==='scholar')?.status).toBe('held');expect(preview.plans.find(p=>p.role==='scholar')?.reason).toMatch(/Preserving/);});
 it('refuses spending future income',()=>{const s=enabled('marshal');s.stock.supplies=100;expect(councilPlan(s,'marshal').status).toBe('held');expect(endTurn(s).scout.tile).toBe(s.scout.tile);});
 it('does not duplicate a manual research project',()=>{const funded=enabled('scholar');funded.stock.data=90;const s=startJob(funded,'research');expect(councilPlan(s,'scholar').status).toBe('held');expect(endTurn(s).jobs).toHaveLength(1);});
 it('honors a manual Pioneer move and an exploration direction',()=>{let s=enabled('marshal');s=setCouncilOrder(s,'marshal',{priority:'east'});expect(Number(councilPlan(s,'marshal').flight!.split(',')[0])).toBeGreaterThanOrEqual(25);s=moveScout(s,'27,25');expect(councilPlan(s,'marshal').reason).toMatch(/already used/);});
 it('only develops visible owned resources',()=>{const s=enabled('steward');const p=councilPlan(s,'steward');expect(p.kind).toBe('extractor');expect(s.explored).toContain(p.tile);expect(influence(s,world(s).find(t=>t.id===p.tile)!)).toBe(true);expect(s.outposts).toHaveLength(0);});
});
describe('perks and personal command',()=>{
 it('applies steward and scholar perks only to delegated projects',()=>{const s=initialState(42);expect(quote(s,'extractor').cost.materials).toBe(90);expect(quote(s,'extractor','steward').cost.materials).toBe(81);expect(quote(s,'research').turns).toBe(3);expect(quote(s,'research','scholar').turns).toBe(2);expect(councilPlan(enabled('marshal'),'marshal').cost.supplies).toBe(4);});
 it('limits personal bonuses to one discipline and locks switching after commissioning',()=>{let s=setPersonalFocus(initialState(42),'steward');expect(quote(s,'factory').cost.materials).toBe(190);expect(quote(s,'research').cost.materials).toBe(0);s.city.progress[1]=civicPlans[1][1];s=startJob(s,'factory');expect(setPersonalFocus(s,'scholar')).toBe(s);const n=endTurn(s);expect(setPersonalFocus(n,'scholar').personalFocus).toBe('scholar');});
 it('round-trips council configuration, reports and spent allowances',()=>{const s=approveAdvice(enabled('steward','advise'),'steward');expect(deserialize(serialize(s))).toEqual(s);const n=endTurn(s);expect(deserialize(serialize(n))).toEqual(n);});
 it('rejects malformed council orders',()=>{const s=initialState(42);expect(()=>setCouncilOrder(s,'marshal',{priority:'invented'})).toThrow();expect(()=>setCouncilOrder(s,'marshal',{budget:{materials:-1,supplies:0,data:0}})).toThrow();expect(()=>deserialize(JSON.stringify({...s,council:null}))).toThrow();});
 it('runs a sustained automated campaign without invalid state or duplicate report turns',()=>{let s:State=initialState(42);for(const r of ['marshal','steward','scholar'] as CouncilRole[])s=setCouncilOrder(s,r,{mode:'automate'});for(let i=0;i<40;i++){s=endTurn(s);expect(deserialize(serialize(s))).toEqual(s);expect(s.stock.supplies).toBeGreaterThanOrEqual(0);}expect(s.councilReports).toHaveLength(8);expect(new Set(s.councilReports.map(r=>r.turn)).size).toBe(8);expect(s.explored.length).toBeGreaterThan(37);});
});

describe('economic priorities',()=>{
 it('starts the Trading Post before the Exchange and leaves active work alone',()=>{
   const s=setCouncilOrder(enabled('steward'),'steward',{priority:'gold'})
   expect(councilPreview(s).state.city.active).toBe(5);s.city.progress[5]=civicPlans[5][1];expect(councilPreview(s).state.city.active).toBe(4)
   s.city.active=2;s.realm.levels[0]=3
   expect(councilPreview(s).state.city.active).toBe(2)
   expect(councilPlan(s,'steward').status).toBe('held')
 })
 it('requires Steam power, respects gold limits and buys the Market only once',()=>{
   const s=setCouncilOrder(enabled('steward'),'steward',{priority:'gold'})
   s.city.progress[4]=civicPlans[4][1]
   expect(councilPlan(s,'steward').reason).toMatch(/Steam power/)
   s.realm.levels[0]=3
   s.council.steward.budget.gold=79
   expect(councilPreview(s).state.realm.market).toBe(false)
   s.council.steward.budget.gold=80
   s.realm.gold=119
   expect(councilPreview(s).state.realm.market).toBe(false)
   s.realm.gold=120
   const n=councilPreview(s).state
   expect(n.realm.gold).toBe(40)
   expect(n.realm.market).toBe(true)
   expect(n.council.steward.spent.gold).toBe(80)
   expect(deserialize(serialize(n))).toEqual(n)
   expect(councilPlan(endTurn(s),'steward').status).toBe('held')
 })
 it('matches production to the chosen resource and migrates obsolete power orders',()=>{
   const s=enabled('steward')
   for(const [priority,civic] of [['supplies',0],['materials',1]] as const)
     expect(councilPlan(setCouncilOrder(s,'steward',{priority}),'steward').civic).toBe(civic)
   s.council.steward.priority='power'
   expect(deserialize(serialize(s)).council.steward.priority).toBe('balanced')
 })
 it('can keep building extractors at factory level four',()=>{
   const s=enabled('steward')
   s.factory=3
   expect(councilPlan(s,'steward').kind).toBe('extractor')
   s.factory=4
   expect(councilPlan(s,'steward').kind).toBe('extractor')
 })
})
