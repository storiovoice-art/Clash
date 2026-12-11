import { getArenaConfig } from '../src/logic/ladder/arenaConfig';
import { JsonStore, MemoryKV } from '../src/logic/ladder/arenaState';
import { mapIcons } from '../src/logic/ladder/series';
import { ArenaService } from '../src/logic/ladder/service';
import { generateTournament, normalizeTournament, opponentOf, playerIndex, playerSeries, playerSide, vetoPending, type Tournament } from '../src/logic/ladder/tournament';
import type { MapStat } from '../src/logic/maps/mapPrefs';
import {
  applyMove,
  autoComplete,
  botConsistency,
  botMove,
  botPreferences,
  coinFlip,
  deciderMap,
  isVetoComplete,
  moveError,
  newVeto,
  nextStep,
  normalizeVeto,
  playOrder,
  randomMove,
  remainingMaps,
  type VetoState,
} from '../src/logic/maps/veto';
import { Rng } from '../src/logic/rng';
import type { Team } from '../src/logic/types';

const POOL = [2, 5, 9, 1, 7, 4, 10];
const avatar = { head: 0, headwear: 1, accessory: 1, bg: 0, frame: 0 };

/** Spielt eine Veto-Phase komplett mit Zufallszügen durch. */
function playOut(v: VetoState): void {
  while (!isVetoComplete(v)) applyMove(v, randomMove(v), nextStep(v)!.team);
}

function service(seed: number, kv = new MemoryKV()) {
  const svc = new ArenaService(new JsonStore(kv), seed);
  svc.saveProfile({ version: 1, name: 'Testkönig', avatar });
  return { svc, kv };
}

describe('Map-Veto: Ablauf', () => {
  it('Bo3 und Bo5 folgen genau der vorgegebenen Zugfolge (Seite A beginnt)', () => {
    const expected: Record<number, string> = {
      3: 'A-ban B-ban A-pick B-pick A-ban B-ban',
      5: 'A-ban B-ban A-pick B-pick A-pick B-pick',
    };
    for (const bo of [3, 5] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const v = newVeto(POOL, bo, seed);
        const seq: string[] = [];
        while (!isVetoComplete(v)) {
          const st = nextStep(v)!;
          expect(st.team).toBe(st.side === 'A' ? v.first : 1 - v.first);
          seq.push(`${st.side}-${st.action}`);
          applyMove(v, randomMove(v), st.team);
        }
        expect(seq.join(' ')).toBe(expected[bo]);
        expect(playOrder(v)).toHaveLength(bo);
      }
    }
  });

  it('Münzwurf ist deterministisch und fällt für beide Seiten', () => {
    expect(coinFlip(123)).toBe(coinFlip(123));
    const sides = new Set<Team>();
    for (let s = 0; s < 40; s++) sides.add(coinFlip(s));
    expect(sides.size).toBe(2);
    expect(newVeto(POOL, 3, 77).first).toBe(coinFlip(77));
  });

  it('jede Map wird höchstens einmal gesperrt oder gewählt, Decider ist immer die verbleibende Map', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const bo of [3, 5] as const) {
        const v = newVeto(POOL, bo, seed);
        playOut(v);
        const used = v.moves.map((m) => m.map);
        expect(new Set(used).size).toBe(used.length);
        expect(used).toHaveLength(POOL.length - 1);
        const rest = POOL.filter((m) => !used.includes(m));
        expect(rest).toHaveLength(1);
        expect(deciderMap(v)).toBe(rest[0]);
        expect(playOrder(v)[bo - 1]).toBe(rest[0]);
        expect(new Set(playOrder(v)).size).toBe(bo);
      }
    }
  });

  it('gewählte Maps werden in der festgelegten Reihenfolge gespielt', () => {
    const v = newVeto(POOL, 5, 4);
    const A = v.first;
    const B = (1 - A) as Team;
    applyMove(v, 2, A); // A sperrt
    applyMove(v, 5, B); // B sperrt
    applyMove(v, 10, A); // A wählt Map 1
    applyMove(v, 1, B); // B wählt Map 2
    applyMove(v, 9, A); // A wählt Map 3
    applyMove(v, 4, B); // B wählt Map 4
    expect(isVetoComplete(v)).toBe(true);
    expect(playOrder(v)).toEqual([10, 1, 9, 4, 7]);
  });

  it('gesperrte und gewählte Maps lassen sich nicht wählen, falsche Seite und fremde Maps werden abgelehnt', () => {
    const v = newVeto(POOL, 3, 9);
    const A = v.first;
    const B = (1 - A) as Team;
    applyMove(v, 9, A);
    expect(moveError(v, 9, B)).toBe('Map ist gesperrt');
    expect(() => applyMove(v, 9, B)).toThrow();
    expect(() => applyMove(v, 2, A)).toThrow('Nicht am Zug');
    expect(() => applyMove(v, 3, B)).toThrow('Map nicht im Pool');
    applyMove(v, 2, B);
    applyMove(v, 5, A);
    expect(moveError(v, 5, B)).toBe('Map ist schon gewählt');
    expect(remainingMaps(v)).not.toContain(9);
    expect(remainingMaps(v)).not.toContain(5);
    playOut(v);
    expect(() => applyMove(v, remainingMaps(v)[0], A)).toThrow('Veto ist beendet');
    expect(() => newVeto([1, 2, 3], 3, 1)).toThrow();
  });

  it('Zeitlimit: zufällige freie Map, deterministisch je Seed und Zug', () => {
    const maps = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const v = newVeto(POOL, 3, seed);
      const m = randomMove(v);
      expect(POOL).toContain(m);
      expect(randomMove(v)).toBe(m);
      expect(randomMove(newVeto(POOL, 3, seed))).toBe(m);
      maps.add(m);
      applyMove(v, m, nextStep(v)!.team, true);
      expect(v.moves[0].auto).toBe(true);
      expect(remainingMaps(v)).toContain(randomMove(v));
    }
    expect(maps.size).toBeGreaterThan(3);
  });
});

describe('Map-Veto: Bot', () => {
  const strongOn: Record<number, MapStat> = { 2: { played: 10, won: 10 }, 9: { played: 6, won: 0 } };

  it('feste Vorlieben aus der Bot-Kennung', () => {
    expect(botPreferences('t/x', POOL)).toEqual(botPreferences('t/x', POOL));
    expect(botPreferences('t/x', POOL)).not.toEqual(botPreferences('t/y', POOL));
  });

  it('gleicher Seed → gleiche Entscheidungen', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const run = () => {
        const v = newVeto(POOL, 5, seed);
        while (!isVetoComplete(v)) applyMove(v, botMove(v, { key: 'abc/t3', elo: 1800 }, strongOn), nextStep(v)!.team);
        return playOrder(v);
      };
      expect(run()).toEqual(run());
    }
  });

  it('nutzt die Bilanz: sperrt starke Maps des Spielers, wählt schwache (bei hoher ELO)', () => {
    let banStrong = 0;
    let pickWeak = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const v = newVeto(POOL, 3, seed);
      if (botMove(v, { key: `k${seed}`, elo: 5000 }, strongOn) === 2) banStrong++;
      // bis zum ersten Pick vorspulen, ohne Map 9 zu verbrauchen
      applyMove(v, 1, nextStep(v)!.team);
      applyMove(v, 4, nextStep(v)!.team);
      if (botMove(v, { key: `k${seed}`, elo: 5000 }, strongOn) === 9) pickWeak++;
    }
    expect(banStrong).toBeGreaterThanOrEqual(30);
    expect(pickWeak).toBeGreaterThanOrEqual(30);
  });

  it('erst ab minGames Spielen zählt die Bilanz; ohne Bilanz entscheiden die Vorlieben', () => {
    const few: Record<number, MapStat> = { 2: { played: getArenaConfig().mapVeto.minGames - 1, won: 2 } };
    const v = newVeto(POOL, 3, 3);
    const prefs = botPreferences('pref/bot', POOL);
    const fav = [...POOL].sort((a, b) => prefs[a] - prefs[b])[0]; // am wenigsten gemocht → wird gesperrt
    // hohe Konsequenz: Ergebnis ist die unbeliebteste Map (sofern nicht zufällig gewürfelt)
    let hits = 0;
    for (let s = 1; s <= 20; s++) {
      const w = newVeto(POOL, 3, s);
      if (botMove(w, { key: 'pref/bot', elo: 5000 }, few) === fav) hits++;
    }
    expect(hits).toBeGreaterThanOrEqual(15);
    expect(botMove(v, { key: 'pref/bot', elo: 5000 }, few)).toBe(botMove(v, { key: 'pref/bot', elo: 5000 }, {}));
  });

  it('niedrige ELO entscheidet zufälliger als hohe', () => {
    expect(botConsistency(0)).toBeLessThan(botConsistency(2500));
    expect(botConsistency(2500)).toBeLessThan(botConsistency(99999));
    let low = 0;
    let high = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const v = newVeto(POOL, 3, seed);
      if (botMove(v, { key: `k${seed}`, elo: 0 }, strongOn) === 2) low++;
      if (botMove(v, { key: `k${seed}`, elo: 5000 }, strongOn) === 2) high++;
    }
    expect(high).toBeGreaterThan(low + 50);
  });
});

describe('Map-Veto im Turnier', () => {
  it('jedes Turnier hat einen festen Pool aus 7 Maps; Spieler-Serie wartet aufs Veto, Bot-Serien haben Maps aus dem Pool', () => {
    const t = generateTournament(new Rng(5), { name: 'Ich', avatar, elo: 1000 }, 2, []);
    expect(t.mapPool).toHaveLength(7);
    expect(new Set(t.mapPool).size).toBe(7);
    const me = playerIndex(t);
    for (const s of t.rounds[0]) {
      if (s.a === me || s.b === me) {
        expect(s.maps).toEqual([]);
        expect(vetoPending(s)).toBe(true);
        expect(s.veto!.pool).toEqual(t.mapPool);
      } else {
        expect(s.veto).toBeUndefined();
        expect(s.maps).toHaveLength(s.bestOf);
        for (const m of s.maps) expect(t.mapPool).toContain(m);
      }
    }
  });

  it('Veto-Züge werden gespeichert und nach Neustart fortgesetzt; danach gilt die Spielreihenfolge', () => {
    const { svc, kv } = service(21);
    svc.newTournament();
    svc.joinTournament();
    let t = svc.tournament()!;
    const v = playerSeries(t)!.veto!;
    svc.vetoMove(randomMove(v), nextStep(v)!.team);
    svc.vetoMove(randomMove(v), nextStep(v)!.team, true);
    const snapshot = JSON.stringify(v);
    // App-Neustart
    const again = new ArenaService(new JsonStore(kv), 99);
    t = again.tournament()!;
    const s = playerSeries(t)!;
    expect(JSON.stringify(s.veto)).toBe(snapshot);
    expect(s.veto!.moves).toHaveLength(2);
    expect(vetoPending(s)).toBe(true);
    while (vetoPending(s)) again.vetoMove(randomMove(s.veto!), nextStep(s.veto!)!.team);
    expect(s.maps).toEqual(playOrder(s.veto!));
    const third = new ArenaService(new JsonStore(kv), 100);
    expect(playerSeries(third.tournament()!)!.maps).toEqual(s.maps);
    expect(() => third.vetoMove(s.maps[0], 0)).toThrow();
  });

  it('ELO wird pro Serie weiterhin genau einmal angewendet; gespielte Maps stehen in Bracket und Trophäe', () => {
    const { svc } = service(33);
    svc.progress.stats.elo = 1500;
    svc.newTournament();
    svc.joinTournament();
    let trophy = null;
    let eloChanges = 0;
    while (svc.tournament()!.status === 'active') {
      const t = svc.tournament()!;
      const s = playerSeries(t)!;
      const opp = opponentOf(t, s);
      while (vetoPending(s)) {
        const st = nextStep(s.veto!)!;
        const mine = st.team === playerSide(t, s);
        svc.vetoMove(mine ? randomMove(s.veto!) : botMove(s.veto!, { key: `${t.id}/${opp.id}`, elo: opp.elo }, {}), st.team);
      }
      const order = [...s.maps];
      expect(order).toEqual(playOrder(s.veto!));
      // Serien-Embed im Match zeigt die Maps in der gewählten Reihenfolge
      expect(mapIcons(s).map((ic) => ic.map)).toEqual(order);
      expect(mapIcons(s)[0].state).toBe('current');
      const eloBefore = svc.progress.stats.elo;
      let r = svc.recordTournamentMap(true);
      expect(r.rated).toBeNull();
      expect(svc.progress.stats.elo).toBe(eloBefore);
      r = svc.recordTournamentMap(true);
      expect(r.outcome.decided).toBe(true);
      if (r.rated) eloChanges++;
      trophy = r.trophy ?? trophy;
      expect(r.outcome.series.maps).toEqual(order);
      expect(r.outcome.series.eloApplied).toBe(true);
    }
    expect(eloChanges).toBe(3);
    expect(svc.progress.history).toHaveLength(3);
    expect(trophy).not.toBeNull();
    const me = trophy!.bracket.participants.findIndex((p) => p.isPlayer);
    const mine = trophy!.bracket.rounds.flat().filter((s) => s.a === me || s.b === me);
    expect(mine).toHaveLength(3);
    for (const s of mine) expect(s.maps).toEqual(playOrder(s.veto!));
    for (const s of trophy!.bracket.rounds.flat()) {
      expect(s.maps).toHaveLength(s.bestOf);
      for (const m of s.maps) expect(svc.tournament()!.mapPool).toContain(m);
    }
  });

  it('Serie ohne beendetes Veto (Aufgabe/Abbruch) ergänzt die Züge zufällig', () => {
    const { svc } = service(44);
    const t = svc.newTournament();
    svc.joinTournament();
    const s = playerSeries(t)!;
    svc.recordTournamentMap(false);
    expect(isVetoComplete(s.veto!)).toBe(true);
    expect(s.maps).toEqual(playOrder(s.veto!));
    expect(s.veto!.moves.every((m) => m.auto)).toBe(true);
  });

  it('ältere Spielstände ohne Pool und Veto bleiben gültig', () => {
    const t = generateTournament(new Rng(8), { name: 'Ich', avatar, elo: 1000 }, 1, []);
    const old = JSON.parse(JSON.stringify(t)) as Omit<Tournament, 'mapPool'> & { mapPool?: number[] };
    delete old.mapPool;
    for (const s of old.rounds[0]) {
      delete s.veto;
      s.maps = [1, 2, 3].slice(0, s.bestOf);
    }
    const n = normalizeTournament(JSON.parse(JSON.stringify(old)))!;
    expect(n.mapPool).toHaveLength(7);
    expect(n.mapPool).toEqual(normalizeTournament(JSON.parse(JSON.stringify(old)))!.mapPool);
    for (const s of n.rounds[0]) {
      expect(s.maps).toEqual([1, 2, 3].slice(0, s.bestOf));
      expect(vetoPending(s)).toBe(false);
    }
    // Kaputter Veto-Zustand wird verworfen, gültige Züge bleiben
    const v = newVeto(POOL, 3, 2);
    applyMove(v, POOL[0], v.first);
    const broken = { ...v, moves: [...v.moves, { map: POOL[0], action: 'ban', team: 1 - v.first }] };
    expect(normalizeVeto(broken)!.moves).toHaveLength(1);
    expect(normalizeVeto({ bestOf: 4 })).toBeNull();
    autoComplete(v);
    expect(isVetoComplete(v)).toBe(true);
  });
});
