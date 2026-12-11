import { Bot } from '../src/logic/bot';
import { MemoryKV, JsonStore } from '../src/logic/ladder/arenaState';
import { getArenaConfig, validateArenaConfig } from '../src/logic/ladder/arenaConfig';
import { arenaOf, arenaName } from '../src/logic/ladder/elo';
import { newSeries } from '../src/logic/ladder/series';
import { MAPS_KEY, MapPrefs, allMaps, mapCount, normalizeMapData, statText } from '../src/logic/maps/mapPrefs';
import { Match } from '../src/logic/match';
import { Rng } from '../src/logic/rng';
import { cfg } from './helpers';

function prefs(kv = new MemoryKV()) {
  return { kv, p: new MapPrefs(new JsonStore(kv)) };
}

describe('Map-Auswahl in normalen Modi', () => {
  it('Pool sind die 10 Arena-Themen, Konfiguration gültig', () => {
    expect(mapCount()).toBe(10);
    expect(allMaps()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(validateArenaConfig(getArenaConfig())).toEqual([]);
    expect(arenaName(2)).toBe('Nebelmoor');
  });

  it('Standard ist "Zufällig" und wählt vor jedem Match neu', () => {
    const { p } = prefs();
    for (const m of getArenaConfig().mapSelect.modes) expect(p.choice(m)).toBe('random');
    const rng = new Rng(5);
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const n = p.resolve('duel', rng);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(10);
      seen.add(n);
    }
    expect(seen.size).toBeGreaterThan(5);
    // gleicher Seed, gleiche Folge
    const a = new Rng(9);
    const b = new Rng(9);
    expect(Array.from({ length: 8 }, () => p.resolve('duel', a))).toEqual(Array.from({ length: 8 }, () => p.resolve('duel', b)));
  });

  it('feste Wahl bleibt gespeichert (auch nach Neustart) und gilt je Modus', () => {
    const { kv, p } = prefs();
    p.setChoice('survival', 7);
    p.setChoice('duel', 'random');
    p.setChoice('practice', 99); // ungültig: ignoriert
    const again = new MapPrefs(new JsonStore(kv));
    expect(again.choice('survival')).toBe(7);
    expect(again.choice('duel')).toBe('random');
    expect(again.choice('practice')).toBe('random');
    const rng = new Rng(1);
    for (let i = 0; i < 10; i++) expect(again.resolve('survival', rng)).toBe(7);
  });

  it('Arena-Kämpfe nutzen die Map der aktuellen Arena', () => {
    const size = getArenaConfig().arenaSize;
    for (const elo of [0, size - 1, size, 3 * size + 20, 99999]) {
      const map = arenaOf(elo);
      const s = newSeries(1, new Rng(elo + 1), map);
      expect(s.maps).toEqual([map]);
    }
  });

  it('Maps ändern kein Spielergebnis (gleicher Seed, gleiches Ergebnis auf allen Maps)', () => {
    const outcomes = new Set<string>();
    const mapRng = new Rng(3);
    const { p } = prefs();
    for (const map of allMaps()) {
      p.setChoice('duel', map);
      expect(p.resolve('duel', mapRng)).toBe(map);
      const m = new Match({ mode: 'duel', playerDeck: cfg.balance.botDecks[0], seed: 77 });
      const bots = [new Bot(m, 0, 'medium', 78), new Bot(m, 1, 'hard', 79)];
      for (let i = 0; i < 90 * 30 && !m.result; i++) {
        for (const b of bots) b.update(1 / 30);
        m.step(1 / 30);
        const ev = m.drainEvents();
        for (const b of bots) b.onEvents(ev);
      }
      const hp = m.entities
        .filter((e) => e.kind === 'tower')
        .map((e) => Math.round(e.hp))
        .join(',');
      outcomes.add(`${m.result?.winner ?? '-'}|${hp}|${m.unitCount()}`);
    }
    expect(outcomes.size).toBe(1);
  });

  it('Migration: neuer Speicherbereich startet bei 0, kaputte Werte werden bereinigt', () => {
    const { kv, p } = prefs();
    expect(kv.getItem(MAPS_KEY)).toBeNull();
    for (const m of allMaps()) expect(p.stat(m)).toEqual({ played: 0, won: 0 });
    expect(p.vetoTimer).toBe(true);
    const d = normalizeMapData({ choice: { duel: 3, x: 'foo', y: 0 }, stats: { 2: { played: 3, won: 9 }, 44: { played: 1, won: 1 } }, vetoTimer: false });
    expect(d.choice).toEqual({ duel: 3 });
    expect(d.stats).toEqual({ 2: { played: 3, won: 3 } });
    expect(d.vetoTimer).toBe(false);
    expect(statText(undefined)).toBe('Noch nicht gespielt');
    expect(statText({ played: 8, won: 5 })).toBe('5 Siege, 3 Niederlagen');
    expect(statText({ played: 2, won: 1 })).toBe('1 Sieg, 1 Niederlage');
  });
});

describe('Statistik pro Map', () => {
  it('zählt genau einmal pro Match (gleiche Match-Kennung zählt nicht doppelt)', () => {
    const { kv, p } = prefs();
    expect(p.record(3, true, 'match-a')).toBe(true);
    expect(p.record(3, true, 'match-a')).toBe(false);
    expect(p.record(3, false, 'match-b')).toBe(true);
    expect(p.record(4, false, 'match-c')).toBe(true);
    expect(p.stat(3)).toEqual({ played: 2, won: 1 });
    expect(p.stat(4)).toEqual({ played: 1, won: 0 });
    expect(p.record(99, true, 'match-d')).toBe(false);
    // nach Neustart: Werte erhalten, Kennung bleibt gezählt
    const again = new MapPrefs(new JsonStore(kv));
    expect(again.stat(3)).toEqual({ played: 2, won: 1 });
    expect(again.record(3, true, 'match-a')).toBe(false);
    // Speicher der Kennungen bleibt begrenzt
    for (let i = 0; i < 100; i++) again.record(1, true, `m${i}`);
    expect(again.data.counted.length).toBe(getArenaConfig().mapSelect.tokenMemory);
    expect(again.stat(1)).toEqual({ played: 100, won: 100 });
    expect(again.allStats()[1].played).toBe(100);
  });
});
