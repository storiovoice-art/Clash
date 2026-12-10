import { describe, expect, it } from 'vitest';
import { Bot } from '../src/logic/bot';
import { Match } from '../src/logic/match';
import type { Team } from '../src/logic/types';
import { cfg, newMatch, run, setHand, tower } from './helpers';

const card = (id: string) => cfg.cardById[id];
const knight = card('ritter');
const building = card('kanonenturm');
const z = cfg.balance.placementZone;

function destroyGuard(m: Match, team: Team, lane: 0 | 1): void {
  const t = tower(m, team, 'guard', lane);
  m.damageEntity(t, t.hp + 1, (1 - team) as Team);
}

describe('Erweiterte Platzierungszone', () => {
  it('vorher ist die Gegnerhälfte gesperrt', () => {
    const m = newMatch();
    expect(m.isValidPlacement(0, knight, 3.5, 11)).toBe(false);
    expect(m.isValidPlacement(0, knight, 14.5, 11)).toBe(false);
    expect(m.isValidPlacement(1, knight, 3.5, 19)).toBe(false);
    expect(m.zoneRects(0)).toEqual([]);
  });

  it('nach dem linken Wachturm nur die linke Bahnhälfte, rechts bleibt gesperrt', () => {
    const m = newMatch();
    destroyGuard(m, 1, 0);
    const ev = m.drainEvents();
    expect(ev.some((e) => e.type === 'zoneUnlocked' && e.team === 0 && e.lane === 0)).toBe(true);
    expect(m.isValidPlacement(0, knight, 3.5, 11)).toBe(true);
    expect(m.isValidPlacement(0, knight, 3.5, 6)).toBe(true); // Standfläche des Turms
    expect(m.isValidPlacement(0, knight, 3.5, cfg.balance.arena.riverTop - z.depthFromRiver - 1)).toBe(false); // hinter dem Turm
    expect(m.isValidPlacement(0, knight, 14.5, 11)).toBe(false);
    // der Bot hat keine Zone gewonnen
    expect(m.isValidPlacement(1, knight, 3.5, 19)).toBe(false);
  });

  it('nach dem rechten Wachturm die rechte Hälfte', () => {
    const m = newMatch();
    destroyGuard(m, 1, 1);
    expect(m.isValidPlacement(0, knight, 14.5, 9)).toBe(true);
    expect(m.isValidPlacement(0, knight, 3.5, 9)).toBe(false);
  });

  it('symmetrisch für den Bot auf der Spielerseite', () => {
    const m = newMatch();
    destroyGuard(m, 0, 0);
    expect(m.isValidPlacement(1, knight, 3.5, 19)).toBe(true);
    expect(m.isValidPlacement(1, knight, 3.5, 24)).toBe(true);
    expect(m.isValidPlacement(1, knight, 14.5, 19)).toBe(false);
    expect(m.isValidPlacement(0, knight, 3.5, 11)).toBe(false);
  });

  it('Fluss, stehende Türme und Thronbereich bleiben gesperrt', () => {
    const m = newMatch();
    destroyGuard(m, 1, 0);
    destroyGuard(m, 1, 1);
    expect(m.isValidPlacement(0, knight, 1, 15)).toBe(false); // Fluss
    expect(m.isValidPlacement(0, knight, 3.5, 15)).toBe(false); // Brücke ist auch kein Bauplatz
    expect(m.isValidPlacement(0, knight, 9, 2.7 + 2)).toBe(false); // am Thron
    expect(m.isValidPlacement(0, knight, 8.5, 4.9)).toBe(false); // knapp im Sperrkreis
    expect(m.isValidPlacement(0, knight, 2, 11)).toBe(true);
  });

  it('Gebäude laut Konfiguration erlaubt', () => {
    const m = newMatch();
    destroyGuard(m, 1, 0);
    expect(m.isValidPlacement(0, building, 3.5, 11)).toBe(z.buildingsAllowed);
  });

  it('Zauber, Koboldfass und Gräber unverändert', () => {
    const a = newMatch();
    const b = newMatch();
    destroyGuard(b, 1, 0);
    const pts: [number, number][] = [
      [3.5, 11],
      [9, 5],
      [14.5, 11],
      [1, 15],
      [9, 3],
      [3.5, 6],
    ];
    for (const id of ['blitztrank', 'eistrank', 'koboldfass', 'graeber']) {
      const c = card(id);
      for (const [x, y] of pts) {
        // Der Turm selbst ist nach dem Fall frei, das galt für 'anywhere' schon vorher
        if (x === 3.5 && y === 6) continue;
        expect(b.isValidPlacement(0, c, x, y)).toBe(a.isValidPlacement(0, c, x, y));
      }
    }
  });

  it('Überlebensmodus ohne Zone', () => {
    const m = new Match({ mode: 'survival', playerDeck: cfg.balance.defaultDeck, seed: 1 });
    expect(m.zonesEnabled).toBe(false);
  });

  it('clampPlacement nutzt die Zone, aber nur nach der Freischaltung', () => {
    const m = newMatch();
    const before = m.clampPlacement(1, knight, { x: 3.5, y: 19 });
    expect(before.y).toBeLessThanOrEqual(cfg.balance.arena.riverTop);
    destroyGuard(m, 0, 0);
    const after = m.clampPlacement(1, knight, { x: 3.5, y: 19 });
    expect(after).toEqual({ x: 3.5, y: 19 });
    // Wunsch am Thron wird aus dem Sperrbereich geschoben
    const nearThrone = m.clampPlacement(1, knight, { x: 8, y: 25 });
    expect(m.isValidPlacement(1, knight, nearThrone.x, nearThrone.y)).toBe(true);
  });

  it('Bot (Schwer) setzt nach gefallenem Wachturm Einheiten in die Zone', () => {
    let used = false;
    for (let seed = 1; seed <= 8 && !used; seed++) {
      const m = newMatch('duel', seed);
      destroyGuard(m, 0, 0);
      destroyGuard(m, 0, 1);
      const bot = new Bot(m, 1, 'hard', seed);
      for (let i = 0; i < 900 && !m.result; i++) {
        setHand(m, 1, ['ritter', 'armbrustschuetze', 'riese', 'ritter']);
        m.players[1].mana.value = 10;
        bot.update(1 / 10);
        m.step(1 / 10);
        for (const e of m.drainEvents()) if (e.type === 'cardPlayed' && e.team === 1 && e.y > cfg.balance.arena.riverBottom) used = true;
        if (used) break;
      }
    }
    expect(used).toBe(true);
  });

  it('Zonen werden nur einmal gemeldet', () => {
    const m = newMatch();
    destroyGuard(m, 1, 0);
    run(m, 0.1);
    expect(m.zoneLanes[0]).toEqual([true, false]);
  });
});
