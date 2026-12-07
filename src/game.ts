export type Resource = 'materials' | 'supplies' | 'data';
export type Stock = Record<Resource, number>;
export type JobKind = 'factory' | 'research' | 'recruit' | 'generator' | 'outpost' | 'extractor';
export type Tile = { id: string; q: number; r: number; terrain: 'waste' | 'ridge' | 'ruins' | 'water'; resource?: Resource; name?: string; rival?: boolean };
export type Job = { id: number; kind: JobKind; tile?: string; remaining: number; total: number; cost: Stock };
export type State = { version: 1; turn: number; stock: Stock; factory: number; tech: number; generators: number; civilians: number; troops: number; outposts: string[]; extractors: string[]; jobs: Job[]; nextId: number; log: string[] };
export const CAPITAL = '2,4';
export const RIVAL = '9,2';
export const tiles: Tile[] = Array.from({ length: 80 }, (_, i) => {
  const q = i % 10, r = Math.floor(i / 10), id = `${q},${r}`;
  const ridge = ['4,0', '4,1', '5,1', '6,6', '7,6', '7,7', '0,0'].includes(id);
  const water = ['0,6', '0,7', '1,7', '9,6', '9,7'].includes(id);
  const resources: Record<string, Resource> = { '3,4': 'materials', '1,4': 'supplies', '2,3': 'data', '4,4': 'materials', '5,3': 'data', '3,6': 'supplies', '6,2': 'materials', '7,4': 'supplies', '8,5': 'data', '1,1': 'materials', '7,1': 'data', '5,6': 'materials' };
  const names: Record<string, string> = { [CAPITAL]: 'Ironhaven', [RIVAL]: 'Redridge', '3,4': 'Cinder salvage', '1,4': 'Old reservoir', '2,3': 'Archive Nine', '4,4': 'Iron graveyard', '5,3': 'Silent relay', '3,6': 'Lowland wells', '6,2': 'Blackrock seam', '7,4': 'Ashwater basin' };
  return { id, q, r, terrain: ridge ? 'ridge' : water ? 'water' : resources[id] === 'data' ? 'ruins' : 'waste', resource: resources[id], name: names[id], rival: q >= 8 && r <= 3 };
});
export const tileById = (id: string) => tiles.find(t => t.id === id)!;
export const distance = (a: Tile, b: Tile) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));
export function influence(s: State, t: Tile) { return !t.rival && [CAPITAL, ...s.outposts].some(id => distance(tileById(id), t) <= 1); }
export function initialState(): State { return { version: 1, turn: 1, stock: { materials: 480, supplies: 520, data: 100 }, factory: 1, tech: 0, generators: 1, civilians: 800, troops: 100, outposts: [], extractors: [], jobs: [], nextId: 1, log: ['Your council awaits orders. Rebuild Ironhaven. Claim the frontier.'] }; }
export const titles: Record<JobKind, string> = { factory: 'Upgrade foundry', research: 'Research extraction', recruit: 'Train 100 troops', generator: 'Build generator', outpost: 'Establish outpost', extractor: 'Build extractor' };
export function quote(s: State, kind: JobKind): { cost: Stock; turns: number } {
  const amounts: Record<JobKind, [number, number, number, number]> = { factory: [180 + (s.factory - 1) * 90, 0, 0, 2], research: [60, 0, 80 + s.tech * 40, 3], recruit: [70, 120, 0, 2], generator: [160, 30, 0, 2], outpost: [140, 70, 0, 2], extractor: [90, 0, 0, 1] };
  const [materials, supplies, data, turns] = amounts[kind]; return { cost: { materials, supplies, data }, turns };
}
export const power = (s: State) => ({ used: 20 + s.factory * 15 + s.extractors.length * 5, capacity: s.generators * 80 });
export function income(s: State): Stock {
  const rate: Stock = { materials: 35 + s.factory * 20, supplies: 65 - Math.ceil(s.troops / 10) - s.outposts.length * 5, data: 12 };
  for (const id of s.extractors) { const t = tileById(id); if (influence(s, t) && t.resource) rate[t.resource] += 25 + s.tech * 10; }
  return rate;
}
export function blocked(s: State, kind: JobKind, id?: string): string | null {
  const { cost } = quote(s, kind);
  if (s.jobs.length >= 4) return 'All four project crews are occupied.';
  if (kind !== 'recruit' && kind !== 'outpost' && kind !== 'extractor' && s.jobs.some(j => j.kind === kind)) return 'This project is already underway.';
  if (kind === 'factory' && s.factory >= 4) return 'Foundry is at maximum level.';
  if (kind === 'research' && s.tech >= 3) return 'Extraction research is complete.';
  if (kind === 'recruit' && s.civilians < 100) return 'Requires 100 available civilians.';
  const p = power(s), reserved = s.jobs.reduce((n, j) => n + (j.kind === 'factory' ? 15 : j.kind === 'extractor' ? 5 : 0), 0);
  if ((kind === 'factory' || kind === 'extractor') && p.used + reserved + (kind === 'factory' ? 15 : 5) > p.capacity) return 'Insufficient power. Build a generator first.';
  if (kind === 'outpost' || kind === 'extractor') {
    const t = tiles.find(t => t.id === id);
    if (!t) return 'Select a map sector first.';
    if (t.rival) return 'Rival territory. Conquest arrives in a later milestone.';
    if (t.terrain === 'ridge' || t.terrain === 'water') return 'This terrain cannot support construction.';
    if (s.jobs.some(j => j.tile === id)) return 'Construction is already underway here.';
    if (kind === 'outpost') {
      if (id === CAPITAL || s.outposts.includes(id!)) return 'This sector already has a settlement.';
      if (![CAPITAL, ...s.outposts].some(home => distance(tileById(home), t) <= 3)) return 'Build within 3 hexes of a city or completed outpost.';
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
  if (kind === 'recruit') next.civilians -= 100;
  next.jobs.push({ id: next.nextId++, kind, tile, remaining: turns, total: turns, cost });
  next.log = [`${titles[kind]} commissioned${tile ? ` at ${tileById(tile).name || `sector ${tile}`}` : ''}.`, ...next.log].slice(0, 30);
  return next;
}
export function cancelJob(s: State, id: number): State {
  const job = s.jobs.find(j => j.id === id); if (!job) return s;
  const n = structuredClone(s); n.jobs = n.jobs.filter(j => j.id !== id);
  for (const key of Object.keys(job.cost) as Resource[]) n.stock[key] += job.cost[key];
  if (job.kind === 'recruit') n.civilians += 100;
  n.log = [`${titles[job.kind]} cancelled. Resources refunded.`, ...n.log].slice(0, 30); return n;
}
export function endTurn(s: State): State {
  const n = structuredClone(s), rate = income(s), messages: string[] = [];
  n.turn++;
  for (const key of Object.keys(rate) as Resource[]) n.stock[key] = Math.max(0, n.stock[key] + rate[key]);
  if (s.stock.supplies + rate.supplies < 0) messages.push('Supply shortage: recruitment is constrained until reserves recover.');
  for (const job of n.jobs) {
    job.remaining--;
    if (job.remaining > 0) continue;
    if (job.kind === 'factory') n.factory++;
    if (job.kind === 'research') n.tech++;
    if (job.kind === 'generator') n.generators++;
    if (job.kind === 'recruit') n.troops += 100;
    if (job.kind === 'outpost') n.outposts.push(job.tile!);
    if (job.kind === 'extractor') n.extractors.push(job.tile!);
    messages.push(`${titles[job.kind]} complete.`);
  }
  n.jobs = n.jobs.filter(j => j.remaining > 0);
  n.log = [`Turn ${n.turn}: ${messages.join(' ') || 'Production collected. The frontier holds.'}`, ...n.log].slice(0, 30);
  return n;
}
export function serialize(s: State) { return JSON.stringify(s); }
export function deserialize(raw: string): State {
  const s = JSON.parse(raw) as State;
  const integer = (n: unknown, min = 0) => Number.isSafeInteger(n) && (n as number) >= min;
  const ids = (a: unknown) => Array.isArray(a) && new Set(a).size === a.length && a.every(id => typeof id === 'string' && tiles.some(t => t.id === id && !t.rival && t.terrain !== 'water' && t.terrain !== 'ridge'));
  if (!s || s.version !== 1 || !integer(s.turn, 1) || !s.stock || !['materials', 'supplies', 'data'].every(k => integer(s.stock[k as Resource])) || !integer(s.factory, 1) || s.factory > 4 || !integer(s.tech) || s.tech > 3 || !integer(s.generators, 1) || !integer(s.civilians) || !integer(s.troops) || !integer(s.nextId, 1) || !ids(s.outposts) || s.outposts.includes(CAPITAL) || !ids(s.extractors) || !s.extractors.every(id => tileById(id).resource && influence(s, tileById(id))) || !Array.isArray(s.jobs) || s.jobs.length > 4 || !Array.isArray(s.log) || !s.log.every(x => typeof x === 'string')) throw new Error('This save is incompatible or damaged.');
  if (!s.jobs.every(j => j && Object.hasOwn(titles, j.kind) && integer(j.id, 1) && j.id < s.nextId && integer(j.total, 1) && integer(j.remaining, 1) && j.remaining <= j.total && j.cost && ['materials', 'supplies', 'data'].every(k => integer(j.cost[k as Resource])) && (!['outpost', 'extractor'].includes(j.kind) || typeof j.tile === 'string' && tiles.some(t => t.id === j.tile && !t.rival && t.terrain !== 'water' && t.terrain !== 'ridge')))) throw new Error('This save contains invalid projects.');
  return s;
}
