import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { CAPITAL, RIVAL, tiles, influence, type State, type Tile } from './game';
const W = 1120, H = 740, SIZE = 45;
const point = (t: Tile) => ({ x: 70 + t.q * 78 + t.r * 39, y: 110 + t.r * 67.5 });
const corners = (x: number, y: number, s = SIZE) => Array.from({ length: 6 }, (_, i) => new Phaser.Math.Vector2(x + Math.cos((60 * i - 30) * Math.PI / 180) * s, y + Math.sin((60 * i - 30) * Math.PI / 180) * s));
export function WorldMap({ state, selected, onSelect }: { state: State; selected: string; onSelect: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null), scene = useRef<Phaser.Scene | null>(null);
  const current = useRef({ state, selected, onSelect }); current.current = { state, selected, onSelect };
  useEffect(() => {
    class Frontier extends Phaser.Scene {
      create() { scene.current = this; this.renderWorld(); }
      renderWorld() {
        this.children.removeAll(true);
        const { state: s, selected: sel } = current.current;
        const g = this.add.graphics(); g.fillStyle(0x172020); g.fillRect(0, 0, W, H);
        // Restrained survey-grid background.
        g.lineStyle(1, 0x829088, .045);
        for (let x = 0; x < W; x += 24) g.lineBetween(x, 0, x, H);
        for (let y = 0; y < H; y += 24) g.lineBetween(0, y, W, y);
        const label = (x: number, y: number, text: string, size = 12, color = '#b5b5a0') => this.add.text(x, y, text, { fontFamily: 'Georgia, serif', fontSize: size, color, letterSpacing: 2 }).setOrigin(.5);
        label(240, 35, 'T H E   C I N D E R   E X P A N S E', 13, '#64746b');
        label(820, 690, 'S O U T H E R N   A S H L A N D S', 12, '#64746b');
        for (const t of tiles) {
          const { x, y } = point(t), owned = influence(s, t);
          const base = t.terrain === 'water' ? 0x1a3438 : t.terrain === 'ridge' ? 0x303836 : ((t.q * 3 + t.r) % 3 === 0 ? 0x343b32 : 0x30372f);
          g.fillStyle(base); g.fillPoints(corners(x, y), true);
          g.lineStyle(1, 0x6c7863, .23); g.strokePoints(corners(x, y), true);
          if (owned || t.rival) { g.fillStyle(owned ? 0xc6a15b : 0xa9584b, owned ? .12 : .12); g.fillPoints(corners(x, y), true); g.lineStyle(1.5, owned ? 0xc9ab69 : 0xa66857, .45); g.strokePoints(corners(x, y), true); }
          // Fixed terrain marks make the board read as an illustrated survey map.
          for (let k = 0; k < 6; k++) {
            const dx = ((t.q * 17 + k * 19 + t.r * 3) % 54) - 27, dy = ((k * 13 + t.r * 17) % 46) - 23;
            g.lineStyle(1, 0xb0ab7d, .13); g.lineBetween(x + dx, y + dy, x + dx + 4, y + dy - 2);
          }
          if (t.terrain === 'ridge') {
            for (let k = 0; k < 3; k++) { const mx = x - 20 + k * 17, my = y + 12 - k % 2 * 10; g.fillStyle(0x4f574b); g.fillTriangle(mx - 17, my + 10, mx, my - 27, mx + 19, my + 10); g.fillStyle(0x252e2c); g.fillTriangle(mx, my - 27, mx + 4, my + 10, mx + 19, my + 10); g.lineStyle(1, 0x94957b, .5); g.lineBetween(mx - 17, my + 10, mx, my - 27); }
          }
          if (t.terrain === 'water') { g.lineStyle(1, 0x6d9794, .3); for (let k = 0; k < 4; k++) g.lineBetween(x - 20, y - 15 + k * 10, x + 20, y - 15 + k * 10); }
        }
        // Railway links from the capital to commissioned outposts.
        const cap = point(tiles.find(t => t.id === CAPITAL)!);
        for (const id of s.outposts) { const dest = point(tiles.find(t => t.id === id)!); g.lineStyle(5, 0x171e1b, .8); g.lineBetween(cap.x, cap.y, dest.x, dest.y); g.lineStyle(1.5, 0xb39c6a, .65); g.lineBetween(cap.x, cap.y, dest.x, dest.y); }
        for (const t of tiles) {
          const { x, y } = point(t);
          if (t.resource && t.id !== CAPITAL) {
            const col = t.resource === 'materials' ? 0xcba877 : t.resource === 'supplies' ? 0x91b9b0 : 0x9da6ca;
            g.fillStyle(0x17201d, .9); g.fillCircle(x, y, 14); g.lineStyle(1, col, .7); g.strokeCircle(x, y, 14);
            if (t.resource === 'materials') { g.fillStyle(col); g.fillPoints([{ x: x - 7, y: y - 2 }, { x, y: y - 8 }, { x: x + 7, y: y - 2 }, { x: x + 7, y: y + 6 }, { x: x - 7, y: y + 6 }], true); }
            else if (t.resource === 'supplies') { g.fillStyle(col); g.fillTriangle(x, y - 9, x - 6, y + 3, x + 6, y + 3); g.fillCircle(x, y + 3, 6); }
            else { g.lineStyle(2, col); g.strokeRect(x - 6, y - 6, 12, 12); g.lineBetween(x - 10, y, x + 10, y); g.lineBetween(x, y - 10, x, y + 10); }
            if (s.extractors.includes(t.id)) { g.fillStyle(0xaec58f); g.fillCircle(x + 15, y - 12, 4); }
          }
          if (t.id === CAPITAL || t.id === RIVAL || s.outposts.includes(t.id)) {
            const capital = t.id === CAPITAL || t.id === RIVAL, enemy = t.id === RIVAL;
            this.city(g, x, y - 4, capital, enemy);
            const name = t.name || `OUTPOST ${s.outposts.indexOf(t.id) + 1}`;
            this.add.rectangle(x, y + 36, capital ? 132 : 112, 25, 0x101817, .95).setStrokeStyle(1, enemy ? 0x9b6252 : 0xa68b51);
            label(x, y + 36, name.toUpperCase(), capital ? 15 : 11, enemy ? '#d79d88' : '#e0c58d');
          }
          const pending = s.jobs.find(j => j.tile === t.id);
          if (pending) label(x, y + 24, `${pending.remaining}T · BUILDING`, 10, '#e6c486');
          if (t.id === sel) { g.lineStyle(3, 0xf0cb80); g.strokePoints(corners(x, y, SIZE - 3), true); }
          const hit = this.add.zone(x, y, 70, 68).setInteractive({ useHandCursor: true });
          hit.on('pointerdown', () => current.current.onSelect(t.id));
          hit.on('pointerover', () => { this.game.canvas.title = `${t.name || `Sector ${t.id}`} · ${t.resource || t.terrain}`; });
        }
        // Cartographer's compass.
        g.lineStyle(1, 0xc5b481, .6); g.strokeCircle(73, 650, 25); g.lineBetween(73, 620, 73, 680); g.lineBetween(43, 650, 103, 650); g.fillStyle(0xc5b481); g.fillTriangle(73, 625, 68, 652, 78, 652); label(73, 606, 'N', 13, '#c5b481');
      }
      city(g: Phaser.GameObjects.Graphics, x: number, y: number, large: boolean, enemy: boolean) {
        g.fillStyle(0x0d1613, .4); g.fillEllipse(x + 5, y + 12, large ? 100 : 57, 34);
        const count = large ? 7 : 3;
        for (let i = 0; i < count; i++) {
          const bx = x - count * 6 + i * 12, bh = 18 + (i * 13 % 29), by = y + (i % 2) * 8;
          g.fillStyle(i % 2 ? 0x626559 : 0x4a5149); g.fillRect(bx, by - bh, 13, bh);
          g.fillStyle(0x282f2b); g.fillTriangle(bx + 13, by - bh, bx + 20, by - bh - 5, bx + 13, by); g.fillRect(bx + 13, by - bh + 2, 6, bh - 2);
          g.lineStyle(1, 0xa8986a, .7); g.lineBetween(bx, by - bh, bx + 13, by - bh);
          g.fillStyle(enemy ? 0xc77d60 : 0xe7b35c); for (let j = 0; j < Math.floor(bh / 10); j++) g.fillRect(bx + 3, by - bh + 5 + j * 9, 4, 3);
          if (i % 2 === 0) { g.fillStyle(0x909080); g.fillRect(bx + 3, by - bh - 16, 4, 17); g.fillStyle(0x8c968c, .13); g.fillEllipse(bx + 6, by - bh - 23, 13, 18); g.fillEllipse(bx + 13, by - bh - 37, 22, 20); }
        }
      }
    }
    const game = new Phaser.Game({ type: Phaser.AUTO, parent: host.current!, width: W, height: H, backgroundColor: '#172020', scene: Frontier, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, render: { antialias: true }, banner: false, audio: { noAudio: true } });
    return () => { scene.current = null; game.destroy(true); };
  }, []);
  useEffect(() => { (scene.current as (Phaser.Scene & { renderWorld: () => void }) | null)?.renderWorld(); }, [state, selected]);
  return <div ref={host} className="map-canvas" role="img" aria-label="Hex map of the Cinder Expanse. Use the sector selector to inspect and build on map tiles." />;
}
