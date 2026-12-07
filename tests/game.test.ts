import { describe, it, expect } from 'vitest';
import { initialState, startJob, endTurn, cancelJob, blocked, income, influence, tileById, serialize, deserialize, power } from '../src/game';
describe('investment economy', () => {
 it('charges exactly once and only increases output after completion', () => { const s = initialState(); const next = startJob(s, 'factory'); expect(next.stock.materials).toBe(300); expect(s.stock.materials).toBe(480); expect(startJob(next, 'factory')).toBe(next); const t2 = endTurn(next); expect(t2.factory).toBe(1); const t3 = endTurn(t2); expect(t3.factory).toBe(2); expect(t3.stock.materials).toBe(410); expect(income(t3).materials).toBe(75); });
 it('reserves civilians, adds upkeep on completion, refunds cancellation', () => { const s = startJob(initialState(), 'recruit'); expect(s.civilians).toBe(700); expect(s.troops).toBe(100); const complete = endTurn(endTurn(s)); expect(complete.troops).toBe(200); expect(income(complete).supplies).toBe(45); const cancelled = cancelJob(s, s.jobs[0].id); expect(cancelled.stock).toEqual(initialState().stock); expect(cancelled.civilians).toBe(800); });
 it('rejects unaffordable projects and limits simultaneous crews', () => { let s = initialState(); s.stock.materials = 0; expect(startJob(s, 'factory')).toBe(s); s = initialState(); s.stock = {materials: 5000, supplies: 5000, data: 5000}; for (let i = 0; i < 4; i++) s = startJob(s, 'recruit'); expect(s.jobs).toHaveLength(4); expect(blocked(s, 'generator')).toMatch(/crews/); });
 it('reserves power for pending construction', () => { const s = initialState(); s.factory = 3; s.extractors = ['1,4', '2,3']; expect(power(s).used).toBe(75); expect(blocked(s, 'factory')).toMatch(/power/); const queued = startJob(s, 'extractor', '3,4'); expect(queued.jobs).toHaveLength(1); });
});
describe('territorial expansion', () => {
 it('extends influence only after completion and then permits extraction', () => { let s = initialState(); expect(influence(s, tileById('4,4'))).toBe(false); expect(blocked(s, 'extractor', '4,4')).toMatch(/influence/); s = startJob(s, 'outpost', '4,4'); expect(influence(s, tileById('4,4'))).toBe(false); s = endTurn(endTurn(s)); expect(s.outposts).toEqual(['4,4']); expect(influence(s, tileById('5,4'))).toBe(true); s = endTurn(startJob(s, 'extractor', '4,4')); expect(income(s).materials).toBe(80); expect(income(s).supplies).toBe(50); });
 it('rejects duplicate sites, mountains, water, enemies, and distant sites', () => { const s = initialState(); for (const id of ['4,0', '0,7', '9,2', '7,4', '2,4']) expect(blocked(s, 'outpost', id)).toBeTruthy(); expect(blocked(startJob(s, 'outpost', '4,4'), 'outpost', '4,4')).toMatch(/underway/); });
 it('research improves all operating extractors', () => { let s = endTurn(startJob(initialState(), 'extractor', '3,4')); s = startJob(s, 'research'); s = endTurn(endTurn(endTurn(s))); expect(s.tech).toBe(1); expect(income(s).materials).toBe(90); });
});
describe('campaign persistence', () => {
 it('round-trips queued and completed projects', () => { const s = endTurn(startJob(initialState(), 'outpost', '4,4')); expect(deserialize(serialize(s))).toEqual(s); expect(endTurn(deserialize(serialize(s)))).toEqual(endTurn(s)); });
 it('rejects invalid versions, malformed projects, and invalid map references', () => { expect(() => deserialize('{}')).toThrow(); expect(() => deserialize('invalid')).toThrow(); const s = initialState(); expect(() => deserialize(JSON.stringify({...s, version: 2}))).toThrow(); expect(() => deserialize(JSON.stringify({...s, outposts: ['99,99']}))).toThrow(); expect(() => deserialize(JSON.stringify({...s, jobs: [{kind: 'outpost'}]}))).toThrow(); });
 it('never produces negative reserves over a long campaign', () => { const s = initialState(); s.troops = 2000; s.stock.supplies = 0; let n = s; for (let i = 0; i < 100; i++) n = endTurn(n); expect(n.stock.supplies).toBe(0); expect(n.turn).toBe(101); });
});

describe('first foothold campaign', () => {
 it('completes all five introductory goals with shared starting resources and normal income', () => {
   let s = initialState();
   s = startJob(s, 'factory'); s = startJob(s, 'research'); s = startJob(s, 'recruit');
   s = endTurn(endTurn(endTurn(s)));
   s = startJob(s, 'outpost', '4,4'); s = endTurn(endTurn(s));
   s = endTurn(startJob(s, 'extractor', '4,4'));
   expect(s.factory).toBe(2); expect(s.tech).toBe(1); expect(s.troops).toBe(200);
   expect(s.outposts).toEqual(['4,4']); expect(s.extractors).toEqual(['4,4']);
   expect(deserialize(serialize(s))).toEqual(s);
   expect(income(s)).toEqual({materials: 110, supplies: 40, data: 12});
 });
});
