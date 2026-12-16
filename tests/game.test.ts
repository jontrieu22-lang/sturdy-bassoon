import { describe,it,expect } from 'vitest';
import { civicPlans, startBuilding, groundRoutes,initialState,world,tileById,CAPITAL,distance,visibleTiles,moveScout,scoutBlocked,startJob,endTurn,cancelJob,blocked,income,serialize,deserialize,influence,type State } from '../src/game';
const localDeposit=(s:State,type='materials')=>world(s).find(t=>t.resource===type&&influence(s,t))!.id;
describe('seeded worlds',()=>{
 it('creates exactly 50 by 50 unique hexes',()=>{const s=initialState(42),map=world(s);expect(map).toHaveLength(2500);expect(new Set(map.map(t=>t.id)).size).toBe(2500);expect(tileById('49,49',s)).toBeDefined();expect(tileById('50,0',s)).toBeUndefined();expect(tileById('-1,0',s)).toBeUndefined();});
 it('reproduces a seed and varies different seeds',()=>{expect(world(initialState(42))).toEqual(world(initialState(42)));expect(world(initialState(42))).not.toEqual(world(initialState(43)));expect(initialState().seed).not.toBe(initialState().seed);});
 it('guarantees a viable village and accessible opening resources across 50 seeds',()=>{for(let seed=0;seed<50;seed++){const s=initialState(seed);expect(s.civilians).toBe(180);expect(s.troops).toBe(20);expect(tileById(CAPITAL,s)?.terrain).toBe('waste');for(const k of ['materials','supplies','data'])expect(blocked(s,'extractor',localDeposit(s,k))).toBeNull();}});
});
describe('fog and exploration',()=>{
 it('reveals only the starting perimeter',()=>{const s=initialState(42);expect(s.explored).toHaveLength(37);expect(visibleTiles(s).size).toBe(37);expect(s.explored).not.toContain('19,20');});
 it('spends movement and remembers all surveyed terrain',()=>{
  const s=initialState(42),n=moveScout(s,'27,25')
  expect(n.scout.moves).toBe(0)
  expect(n.explored.length).toBeGreaterThan(s.explored.length)
  expect(n.explored).toContain('29,25')
  expect(moveScout(n,'28,25')).toBe(n)
  const home=moveScout(endTurn(n),CAPITAL)
  expect(home.explored).toContain('29,25')
  expect(visibleTiles(home).has('29,25')).toBe(true)
  expect(visibleTiles(deserialize(serialize(home)))).toEqual(new Set(home.explored))
 })
 it('restores two moves each turn and refuses invalid moves',()=>{
  const s=initialState(42)
  expect(scoutBlocked(s,'28,25')).toMatch(/range/)
  expect(moveScout(s,'50,0')).toBe(s)
  expect(endTurn(moveScout(s,'27,25')).scout.moves).toBe(2)
 })
 it('blocks water for the Pioneer',()=>{const s=initialState(5);const water=world(s).find(t=>t.terrain==='water'&&distance(t,tileById(CAPITAL,s)!)<=4)!;expect(moveScout(s,water.id)).toBe(s);expect(groundRoutes(s).has(water.id)).toBe(false)});
 it('blocks remote construction before exposing terrain or deposit information',()=>{const s=initialState(42);expect(blocked(s,'outpost','0,0')).toMatch(/Scout/);expect(blocked(s,'extractor','19,20')).toMatch(/Scout/);});
 it('checkpoints hold territory after the Pioneer leaves',()=>{let s=initialState(42);const target='27,25';expect(startJob(s,'outpost',target)).toBe(s);s=startJob(moveScout(s,target),'outpost',target);s=moveScout(endTurn(s),CAPITAL);expect(visibleTiles(s).has('29,25')).toBe(true);expect(influence(s,tileById('28,24',s)!)).toBe(false);s=endTurn(s);expect(influence(s,tileById('28,24',s)!)).toBe(true);expect(s.outposts).toContain(target);expect(visibleTiles(s).has('29,25')).toBe(true)});
});
describe('village investments',()=>{
 it('charges once and applies production only after completion',()=>{const s=initialState(42);expect(blocked(s,'factory')).toMatch(/Workshop/);s.city.progress[1]=civicPlans[1][1];const q=startJob(s,'factory');expect(q.stock.materials).toBe(40);expect(q.realm.gold).toBe(60);expect(startJob(q,'factory')).toBe(q);const n=endTurn(endTurn(q));expect(n.factory).toBe(2);expect(n.stock.materials).toBe(120);expect(income(n).materials).toBe(60);});
 it('reserves villagers and refunds cancelled troop training',()=>{const s=initialState(42),q=startJob(s,'recruit');expect(q.civilians).toBe(155);expect(q.troops).toBe(20);expect(endTurn(endTurn(q)).troops).toBe(45);expect(cancelJob(q,q.jobs[0].id).stock).toEqual(s.stock);expect(cancelJob(q,q.jobs[0].id).civilians).toBe(180);});
 it('requires resources, spare power, population and crews',()=>{const s=initialState(42);s.city.progress[1]=civicPlans[1][1];s.stock.materials=0;expect(startJob(s,'factory')).toBe(s);s.stock.materials=5000;s.stock.supplies=5000;s.civilians=0;expect(blocked(s,'recruit')).toMatch(/villagers|civilians/);s.civilians=200;let q=s;for(let i=0;i<4;i++)q=startJob(q,'recruit');expect(blocked(q,'generator')).toMatch(/crews/);s.factory=4;expect(blocked(s,'extractor',localDeposit(s))).toMatch(/power/);});
 it('research increases resource yields',()=>{let s=initialState(42);s.stock.data=80;s=endTurn(startJob(s,'extractor',localDeposit(s)));s=startJob(s,'research');s=endTurn(endTurn(endTurn(s)));expect(s.tech).toBe(1);expect(income(s).materials).toBe(55);});
 it('completes all opening investments using ordinary income',()=>{
  const advance=(s:ReturnType<typeof initialState>)=>endTurn(s,"auto")
  let s=startBuilding(initialState(42),1)
  for(let i=0;i<4;i++)s=advance(s)
  s=startJob(s,'factory');s=startJob(s,'recruit');s=advance(advance(s));
  expect(s.troops).toBe(45)
  s=startBuilding(s,5);for(let i=0;i<4&&s.city.active===5;i++)s=advance(s)
  s=startJob(moveScout(s,'27,25'),'outpost','27,25');s=advance(advance(s));s=advance(startJob(s,'extractor',localDeposit(s)));
  expect([s.factory,s.outposts.length,s.extractors.length]).toEqual([2,1,1]);
  s=advance(s);s=startJob(s,'research');s=advance(advance(advance(s)));expect(s.tech).toBe(1);
 });
});
describe('world persistence',()=>{
 it('restores the same map, discoveries, movement and work orders',()=>{let s=moveScout(initialState(90210),'27,25');s=startJob(s,'outpost','27,25');const n=deserialize(serialize(s));expect(n).toEqual(s);expect(world(n)).toEqual(world(s));expect(endTurn(n)).toEqual(endTurn(s));});
 it('rejects legacy saves, invalid seeds and bad exploration state',()=>{const s=initialState(42);for(const patch of [{version:1},{seed:-1},{seed:1.1},{explored:['99,99']},{scout:{tile:'25,25',moves:9}},{explored:[]}])expect(()=>deserialize(JSON.stringify({...s,...patch}))).toThrow();});
 it('keeps exploration in bounds across a long journey',()=>{let s=initialState(12);for(let i=0;i<30;i++){const t=tileById(s.scout.tile,s)!;const dest=[...groundRoutes(s).keys()].sort((a,b)=>tileById(b,s)!.q-tileById(a,s)!.q)[0];s=endTurn(moveScout(s,dest),'auto');expect(deserialize(serialize(s))).toEqual(s);}expect(s.explored.every(id=>!!tileById(id,s))).toBe(true);expect(distance(tileById(CAPITAL,s)!,tileById(s.scout.tile,s)!)).toBeGreaterThan(20);});
});
