export type Resource = 'materials' | 'supplies' | 'data';
export type Stock = Record<Resource, number>;
export type JobKind = 'factory' | 'research' | 'recruit' | 'generator' | 'outpost' | 'extractor';
export type Tile = { id: string; q: number; r: number; terrain: 'waste' | 'ridge' | 'ruins' | 'water'; resource?: Resource; name?: string; rival?: boolean };
export type Job = { id: number; kind: JobKind; tile?: string; remaining: number; total: number; cost: Stock };
export type State = { version: 2; seed: number; explored: string[]; scout: { tile: string; moves: number }; turn: number; stock: Stock; factory: number; tech: number; generators: number; civilians: number; troops: number; outposts: string[]; extractors: string[]; jobs: Job[]; nextId: number; log: string[] };
export const SIZE = 50;
export const CAPITAL = '25,25';
export const SCOUT_MOVES = 4;
export const distance = (a: Pick<Tile, 'q' | 'r'>, b: Pick<Tile, 'q' | 'r'>) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
const cache = new Map<number, Tile[]>();
export function world(s: Pick<State, 'seed'>): Tile[] {
  const cached = cache.get(s.seed); if (cached) return cached;
  let value = s.seed >>> 0;
  const random = () => { value += 0x6D2B79F5; let t = value; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const result: Tile[] = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const q = i % SIZE, r = Math.floor(i / SIZE), n = random(), deposit = random();
    const terrain: Tile['terrain'] = n < .13 ? 'water' : n < .3 ? 'ridge' : n < .38 ? 'ruins' : 'waste';
    return { id: `${q},${r}`, q, r, terrain, resource: terrain === 'water' || terrain === 'ridge' ? undefined : deposit < .1 ? 'supplies' : deposit < .23 ? 'materials' : deposit < .29 ? 'data' : undefined };
  });
  // A viable opening: a walkable village perimeter, with all three resource types.
  for (const t of result) if (distance(t, {q:25,r:25}) <= 2) { t.terrain = 'waste'; t.rival = false; }
  const home = result[25 * SIZE + 25]; home.name = 'Ironhaven'; home.resource = undefined;
  const neighbors = [[26,25],[25,26],[24,26],[24,25],[25,24],[26,24]];
  const offset = Math.floor(random() * 6);
  (['materials','supplies','data'] as Resource[]).forEach((type, i) => { const [q,r] = neighbors[(offset + i * 2) % 6]; const t = result[r * SIZE + q]; t.resource = type; if(type === 'data') t.terrain = 'ruins'; });
  // Remote rival enclaves remain entirely hidden until scouted.
  for (const [q,r,name] of [[5,7,'Redridge'],[43,12,'Brasswatch'],[37,43,'Cinderhold']] as const) {
    for (const t of result) if (distance(t,{q,r}) <= 1) t.rival = true;
    Object.assign(result[r * SIZE + q], { terrain:'waste', name, resource:undefined });
  }
  if (cache.size >= 4) cache.delete(cache.keys().next().value!);
  cache.set(s.seed, result); return result;
}
export function tileById(id: string, s: Pick<State, 'seed'>): Tile | undefined {
  const [q,r] = id.split(',').map(Number);
  return Number.isInteger(q) && Number.isInteger(r) && q >= 0 && r >= 0 && q < SIZE && r < SIZE && id === `${q},${r}` ? world(s)[r * SIZE + q] : undefined;
}
export function influence(s: State, t: Tile) { return !t.rival && [CAPITAL, ...s.outposts].some(id => distance(tileById(id,s)!, t) <= 1); }
export function visibleTiles(s: State): Set<string> {
  const seen = new Set<string>();
  for (const [id, radius] of [[CAPITAL,3], ...s.outposts.map(id => [id,2]), [s.scout.tile,2]] as [string,number][]) {
    const center = tileById(id,s)!;
    for(let dq=-radius; dq<=radius; dq++) for(let dr=-radius; dr<=radius; dr++) {
      const t=tileById(`${center.q+dq},${center.r+dr}`,s); if(t && distance(center,t)<=radius) seen.add(t.id);
    }
  }
  return seen;
}
function discover(s: State) { s.explored = [...new Set([...s.explored, ...visibleTiles(s)])]; }
export function initialState(seed = crypto.getRandomValues(new Uint32Array(1))[0]): State {
  const s: State = { version: 2, seed: seed >>> 0, explored: [], scout: {tile:CAPITAL,moves:SCOUT_MOVES}, turn: 1, stock: { materials: 320, supplies: 240, data: 90 }, factory: 1, tech: 0, generators: 1, civilians: 180, troops: 20, outposts: [], extractors: [], jobs: [], nextId: 1, log: ['A village of 200 survivors. Beyond the watchfires, the world is unknown.'] };
  discover(s); return s;
}
export function scoutBlocked(s: State, id: string): string | null {
  const t = tileById(id,s); if(!t) return 'Select a sector within the world.';
  const steps = distance(tileById(s.scout.tile,s)!,t);
  if(steps===0) return 'The airship is already here.';
  if(steps>s.scout.moves) return `Beyond flight range. ${s.scout.moves} hexes remaining this turn.`;
  return null;
}
export function moveScout(s: State, id: string): State {
  if(scoutBlocked(s,id)) return s;
  const n = structuredClone(s), from = tileById(s.scout.tile,s)!, to = tileById(id,s)!;
  const steps = distance(from,to); n.scout.moves -= steps;
  // Reveal every traversed hex, not only the destination.
  for(let i=1;i<=steps;i++) {
    const q=from.q+(to.q-from.q)*i/steps, r=from.r+(to.r-from.r)*i/steps;
    let x=Math.round(q), z=Math.round(r), y=Math.round(-q-r);
    const dx=Math.abs(x-q), dz=Math.abs(z-r), dy=Math.abs(y+q+r);
    if(dx>dy && dx>dz) x=-y-z; else if(dz>dy) z=-x-y;
    n.scout.tile=`${x},${z}`; discover(n);
  }
  n.scout.tile=id; discover(n);
  n.log=[`Airship surveyed sector ${id}. ${n.explored.length} of 2,500 hexes charted.`,...n.log].slice(0,30); return n;
}
export const titles: Record<JobKind, string> = { factory: 'Upgrade workshop', research: 'Research extraction', recruit: 'Train 25 troops', generator: 'Build generator', outpost: 'Establish outpost', extractor: 'Build extractor' };
export function quote(s: State, kind: JobKind): { cost: Stock; turns: number } {
  const amounts: Record<JobKind, [number, number, number, number]> = { factory: [180 + (s.factory - 1) * 90, 0, 0, 2], research: [60, 0, 80 + s.tech * 40, 3], recruit: [40, 60, 0, 2], generator: [160, 30, 0, 2], outpost: [140, 70, 0, 2], extractor: [90, 0, 0, 1] };
  const [materials, supplies, data, turns] = amounts[kind]; return { cost: { materials, supplies, data }, turns };
}
export const power = (s: State) => ({ used: 20 + s.factory * 15 + s.extractors.length * 5, capacity: s.generators * 80 });
export function income(s: State): Stock {
  const rate: Stock = { materials: 35 + s.factory * 20, supplies: 65 - Math.ceil(s.troops / 10) - s.outposts.length * 5, data: 12 };
  for (const id of s.extractors) { const t = tileById(id,s)!; if (influence(s, t) && t.resource) rate[t.resource] += 25 + s.tech * 10; }
  return rate;
}
export function blocked(s: State, kind: JobKind, id?: string): string | null {
  const { cost } = quote(s, kind);
  if (s.jobs.length >= 4) return 'All four project crews are occupied.';
  if (kind !== 'recruit' && kind !== 'outpost' && kind !== 'extractor' && s.jobs.some(j => j.kind === kind)) return 'This project is already underway.';
  if (kind === 'factory' && s.factory >= 4) return 'Foundry is at maximum level.';
  if (kind === 'research' && s.tech >= 3) return 'Extraction research is complete.';
  if (kind === 'recruit' && s.civilians < 25) return 'Requires 25 available civilians.';
  const p = power(s), reserved = s.jobs.reduce((n, j) => n + (j.kind === 'factory' ? 15 : j.kind === 'extractor' ? 5 : 0), 0);
  if ((kind === 'factory' || kind === 'extractor') && p.used + reserved + (kind === 'factory' ? 15 : 5) > p.capacity) return 'Insufficient power. Build a generator first.';
  if (kind === 'outpost' || kind === 'extractor') {
    const t = id ? tileById(id,s) : undefined;
    if (!t) return 'Select a map sector first.';
    if (!visibleTiles(s).has(t.id)) return 'Scout this sector before constructing here.';
    if (t.rival) return 'Rival territory. Conquest arrives in a later milestone.';
    if (t.terrain === 'ridge' || t.terrain === 'water') return 'This terrain cannot support construction.';
    if (s.jobs.some(j => j.tile === id)) return 'Construction is already underway here.';
    if (kind === 'outpost') {
      if (id === CAPITAL || s.outposts.includes(id!)) return 'This sector already has a settlement.';
      if (![CAPITAL, ...s.outposts].some(home => distance(tileById(home,s)!, t) <= 3)) return 'Build within 3 hexes of a city or completed outpost.';
    } else {
      if (!t.resource) return 'This sector has no resource deposit.';
      if (!influence(s, t)) return 'Establish influence over this deposit first.';
      if (s.extractors.includes(id!)) return 'An extractor is already operating here.';
    }
  }
  for (const key of Object.keys(cost) as Resource[]) if (s.stock[key] < cost[key]) return `Requires ${cost[key]} ${key}.`;
  return null;
}
export function startJob(s: State, kind: JobKind, tile?: string): State {
  if (blocked(s, kind, tile)) return s;
  const next = structuredClone(s), { cost, turns } = quote(s, kind);
  for (const key of Object.keys(cost) as Resource[]) next.stock[key] -= cost[key];
  if (kind === 'recruit') next.civilians -= 25;
  next.jobs.push({ id: next.nextId++, kind, tile, remaining: turns, total: turns, cost });
  next.log = [`${titles[kind]} commissioned${tile ? ` at ${tileById(tile,s)!.name || `sector ${tile}`}` : ''}.`, ...next.log].slice(0, 30);
  return next;
}
export function cancelJob(s: State, id: number): State {
  const job = s.jobs.find(j => j.id === id); if (!job) return s;
  const n = structuredClone(s); n.jobs = n.jobs.filter(j => j.id !== id);
  for (const key of Object.keys(job.cost) as Resource[]) n.stock[key] += job.cost[key];
  if (job.kind === 'recruit') n.civilians += 25;
  n.log = [`${titles[job.kind]} cancelled. Resources refunded.`, ...n.log].slice(0, 30); return n;
}
export function endTurn(s: State): State {
  const n = structuredClone(s), rate = income(s), messages: string[] = [];
  n.turn++; n.scout.moves = SCOUT_MOVES;
  for (const key of Object.keys(rate) as Resource[]) n.stock[key] = Math.max(0, n.stock[key] + rate[key]);
  if (s.stock.supplies + rate.supplies < 0) messages.push('Supply shortage: recruitment is constrained until reserves recover.');
  for (const job of n.jobs) {
    job.remaining--;
    if (job.remaining > 0) continue;
    if (job.kind === 'factory') n.factory++;
    if (job.kind === 'research') n.tech++;
    if (job.kind === 'generator') n.generators++;
    if (job.kind === 'recruit') n.troops += 25;
    if (job.kind === 'outpost') n.outposts.push(job.tile!);
    if (job.kind === 'extractor') n.extractors.push(job.tile!);
    messages.push(`${titles[job.kind]} complete.`);
  }
  n.jobs = n.jobs.filter(j => j.remaining > 0);
  n.log = [`Turn ${n.turn}: ${messages.join(' ') || 'Production collected. The frontier holds.'}`, ...n.log].slice(0, 30);
  discover(n);
  return n;
}
export function serialize(s: State) { return JSON.stringify(s); }
export function deserialize(raw: string): State {
  const s = JSON.parse(raw) as State;
  if (!s || s.version !== 2 || !Number.isInteger(s.seed) || s.seed < 0 || s.seed > 4294967295) throw new Error('This save needs a new-world campaign.');
  const tiles = world(s);
  const integer = (n: unknown, min = 0) => Number.isSafeInteger(n) && (n as number) >= min;
  const ids = (a: unknown) => Array.isArray(a) && new Set(a).size === a.length && a.every(id => typeof id === 'string' && tiles.some(t => t.id === id && !t.rival && t.terrain !== 'water' && t.terrain !== 'ridge'));
  if (!s || s.version !== 2 || !integer(s.turn, 1) || !s.stock || !['materials', 'supplies', 'data'].every(k => integer(s.stock[k as Resource])) || !integer(s.factory, 1) || s.factory > 4 || !integer(s.tech) || s.tech > 3 || !integer(s.generators, 1) || !integer(s.civilians) || !integer(s.troops) || !integer(s.nextId, 1) || !ids(s.outposts) || s.outposts.includes(CAPITAL) || !ids(s.extractors) || !s.extractors.every(id => tileById(id,s)!.resource && influence(s, tileById(id,s)!)) || !Array.isArray(s.jobs) || s.jobs.length > 4 || !Array.isArray(s.log) || !s.log.every(x => typeof x === 'string')) throw new Error('This save is incompatible or damaged.');
  if (!s.jobs.every(j => j && Object.hasOwn(titles, j.kind) && integer(j.id, 1) && j.id < s.nextId && integer(j.total, 1) && integer(j.remaining, 1) && j.remaining <= j.total && j.cost && ['materials', 'supplies', 'data'].every(k => integer(j.cost[k as Resource])) && (!['outpost', 'extractor'].includes(j.kind) || typeof j.tile === 'string' && tiles.some(t => t.id === j.tile && !t.rival && t.terrain !== 'water' && t.terrain !== 'ridge')))) throw new Error('This save contains invalid projects.');
  if (!s.scout || !tileById(s.scout.tile,s) || !integer(s.scout.moves) || s.scout.moves > SCOUT_MOVES || !Array.isArray(s.explored) || s.explored.length > SIZE * SIZE || new Set(s.explored).size !== s.explored.length || !s.explored.every(id => typeof id === 'string' && tileById(id,s)) || ![...visibleTiles(s)].every(id=>s.explored.includes(id))) throw new Error('Invalid exploration data.');
  return s;
}
