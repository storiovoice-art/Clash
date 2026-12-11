// Tests der Stufe 8: zwölf neue Karten (Konfiguration, Zielregeln, Ballon-Absturz, Pfeilhagel, Kartenlevel),
// Konter-Simulationen und ausrüstbare Emote-Slots.
import { canTarget, type Entity } from '../src/logic/combat';
import { getChatConfig } from '../src/logic/chat/chatConfig';
import { defaultEmoteSlots, equipEmote, equippedEmotes, EMOTE_SLOTS_KEY, loadEmoteSlots, normalizeEmoteSlots, saveEmoteSlots } from '../src/logic/chat/emoteSlots';
import { panelLayout } from '../src/logic/chat/panelLayout';
import { MemoryKV } from '../src/logic/ladder/arenaState';
import { Match } from '../src/logic/match';
import { cardStatsAt, levelFactors, scaledSpell, upgradeCost } from '../src/logic/progress/levels';
import { Progression } from '../src/logic/progress/progressState';
import type { Team } from '../src/logic/types';
import { EMOTES } from '../src/game/emotes/index';
import { cfg, clearTowers, newMatch, run, setHand, tower } from './helpers';

const NEW_CARDS = ['pfeilhagel', 'sigmarider', 'kobolde', 'koboldarmee', 'riesenkobold', 'samurai', 'heissluftballon', 'bogenschuetzinnen', 'speerwerfer', 'schildwache', 'greif', 'luftabwehrturm'];
const SWARMS = ['skelettarmee', 'fledermausschwarm', 'kobolde', 'koboldarmee'];
const allCards = cfg.cards.map((c) => c.id);

function play(m: Match, team: Team, id: string, x: number, y: number) {
  setHand(m, team, [id, 'skelett', 'ritter', 'drache']);
  m.players[team].mana.value = 10;
  return m.playCard(team, 0, x, y);
}

/** Spawnt die Einheiten einer Karte (wie beim Ausspielen, ohne Platzierungsregeln). */
function spawnCard(m: Match, team: Team, id: string, x: number, y: number): Entity[] {
  const c = cfg.cardById[id];
  const n = c.count ?? 1;
  const out: Entity[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = n > 1 ? 0.35 + 0.12 * n : 0;
    const e = m.spawnUnit(team, c.unit!, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6);
    if (e) out.push(e);
  }
  return out;
}

describe('Stufe 8: neue Karten aus der Konfiguration', () => {
  it('alle 12 neuen Karten laden mit Kosten, Typ und Einheit', () => {
    for (const id of NEW_CARDS) {
      const c = cfg.cardById[id];
      expect(c, id).toBeDefined();
      expect(c.cost).toBeGreaterThan(0);
      expect(c.name.length).toBeGreaterThan(0);
      expect(c.description.length).toBeGreaterThan(10);
      if (c.type === 'spell') expect(c.spell).toBeDefined();
      else expect(cfg.units[c.unit!], id).toBeDefined();
    }
    expect(cfg.cards.length).toBe(37);
    expect(cfg.cardById.kobolde.count).toBe(2);
    expect(cfg.cardById.koboldarmee.count).toBe(7);
    expect(cfg.cardById.bogenschuetzinnen.count).toBe(2);
    expect(cfg.cardById.luftabwehrturm.type).toBe('building');
    expect(cfg.units.luftabwehrturm.lifetime).toBeGreaterThanOrEqual(25);
    expect(cfg.units.luftabwehrturm.lifetime).toBeLessThanOrEqual(35);
  });

  it('Zielregeln: Sigma Rider nur Türme, Ballon nur Türme und Gebäude, Luftabwehr nur Luft', () => {
    expect(cfg.units.sigmarider.targets).toBe('towers');
    expect(cfg.units.heissluftballon.targets).toBe('buildings');
    expect(cfg.units.heissluftballon.flying).toBe(true);
    expect(cfg.units.luftabwehrturm.targets).toBe('air');
    expect(cfg.units.greif.targets).toBe('all');
    expect(cfg.units.greif.flying).toBe(true);
    const m = newMatch();
    const t = tower(m, 1, 'guard', 0);
    const ritter = m.spawnUnit(1, 'ritter', 9, 8)!;
    const drache = m.spawnUnit(1, 'drache', 9, 8)!;
    const kanone = m.spawnUnit(1, 'kanonenturm', 9, 10)!;
    expect(canTarget('towers', t)).toBe(true);
    for (const e of [ritter, drache, kanone]) expect(canTarget('towers', e)).toBe(false);
    expect(canTarget('buildings', t)).toBe(true);
    expect(canTarget('buildings', kanone)).toBe(true);
    expect(canTarget('buildings', ritter)).toBe(false);
    expect(canTarget('air', drache)).toBe(true);
    expect(canTarget('air', ritter)).toBe(false);
    expect(canTarget('air', t)).toBe(false);
  });

  it('Sigma Rider läuft an Gegnern vorbei und greift nur den Turm an', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    const rider = m.spawnUnit(0, 'sigmarider', g.x, g.y + 9)!;
    // sehr viel Leben, damit er sicher am Turm ankommt (geprüft wird nur die Zielwahl)
    rider.hp = rider.maxHp = 1e6;
    const blockers = [m.spawnUnit(1, 'ritter', g.x + 0.8, g.y + 5)!, m.spawnUnit(1, 'kanonenturm', g.x - 1.5, g.y + 5)!];
    const hp0 = g.hp;
    const ids = new Set(blockers.map((b) => b.id));
    for (let i = 0; i < 30 * 12 && rider.alive; i++) {
      run(m, 1 / 30);
      expect(rider.targetId === null || !ids.has(rider.targetId)).toBe(true);
    }
    expect(g.hp).toBeLessThan(hp0);
  });

  it('Ballon ignoriert Einheiten, Luftabwehr schießt nur auf Flieger', () => {
    const m = newMatch();
    clearTowers(m);
    const flak = m.spawnUnit(0, 'luftabwehrturm', 9, 22, { deployDelay: 0 })!;
    const ritter = m.spawnUnit(1, 'ritter', 9, 19)!;
    const greif = m.spawnUnit(1, 'greif', 12, 18)!;
    const ballon = m.spawnUnit(1, 'heissluftballon', 6, 16)!;
    const hit = new Set<number>();
    for (let i = 0; i < 30 * 6; i++) {
      run(m, 1 / 30);
      if (flak.targetId !== null) hit.add(flak.targetId);
      expect(ballon.targetId === null || ballon.targetId === flak.id).toBe(true);
    }
    expect(hit.has(ritter.id)).toBe(false);
    expect([...hit].some((id) => id === greif.id || id === ballon.id)).toBe(true);
  });

  it('Ballon stürzt beim Tod ab und macht Flächenschaden am Boden (auch an Türmen)', () => {
    const m = newMatch();
    clearTowers(m);
    const ballon = m.spawnUnit(1, 'heissluftballon', 9, 20)!;
    const near = m.spawnUnit(0, 'ritter', 9.6, 20.4)!;
    const far = m.spawnUnit(0, 'ritter', 14, 26)!;
    const air = m.spawnUnit(0, 'drache', 9.4, 19.6)!;
    const hp = [near.hp, far.hp, air.hp];
    const dd = cfg.units.heissluftballon.deathDamage!;
    // Ballon direkt töten (ohne andere Treffer auf die Ritter)
    near.damage = 0;
    air.damage = 0;
    ballon.hp = 1;
    m.damageEntity(ballon, 10, 0);
    let crash = false;
    for (let i = 0; i < 30 * (dd.delay + 0.5); i++) {
      run(m, 1 / 30);
      if (m.events.some((e) => e.type === 'crash')) crash = true;
    }
    expect(crash).toBe(true);
    expect(hp[0] - near.hp).toBeCloseTo(dd.damage, 0);
    expect(far.hp).toBe(hp[1]);
    expect(air.hp).toBe(hp[2]);

    // Absturz auf einen Turm
    const m2 = newMatch();
    const g = tower(m2, 0, 'guard', 0);
    const b2 = m2.spawnUnit(1, 'heissluftballon', g.x, g.y)!;
    const hpT = g.hp;
    b2.hp = 1;
    m2.damageEntity(b2, 10, 0);
    run(m2, dd.delay + 0.3);
    expect(hpT - g.hp).toBeCloseTo(dd.damage * (dd.towerDamageFactor ?? 1), 0);
  });
});

describe('Stufe 8: Pfeilhagel', () => {
  it('vernichtet jeden Schwarm (Skelettarmee, Fledermäuse, Kobolde, Koboldarmee)', () => {
    for (const id of SWARMS) {
      const m = newMatch();
      clearTowers(m);
      const swarm = spawnCard(m, 1, id, 9, 10);
      expect(swarm.length).toBeGreaterThan(1);
      expect(play(m, 0, 'pfeilhagel', 9, 10).ok).toBe(true);
      run(m, cfg.cardById.pfeilhagel.spell!.delay + 0.3);
      expect(swarm.filter((e) => e.alive), id).toHaveLength(0);
    }
  });

  it('macht an Türmen nur stark reduzierten Schaden', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    const hp0 = g.hp;
    expect(play(m, 0, 'pfeilhagel', g.x, g.y).ok).toBe(true);
    run(m, cfg.cardById.pfeilhagel.spell!.delay + 0.2);
    const s = cfg.cardById.pfeilhagel.spell!;
    const loss = hp0 - g.hp;
    expect(loss).toBeGreaterThan(0);
    expect(loss).toBeCloseTo(s.damage * s.towerDamageFactor!, 0);
    expect(loss).toBeLessThan(s.damage * 0.35);
  });

  it('trifft Boden und Luft, aber nicht außerhalb des Radius', () => {
    const m = newMatch();
    clearTowers(m);
    const r = cfg.cardById.pfeilhagel.spell!.radius;
    const bat = m.spawnUnit(1, 'fledermaus', 9 + r * 0.6, 10)!;
    const skel = m.spawnUnit(1, 'skelett', 9 - r * 0.6, 10)!;
    const out = m.spawnUnit(1, 'skelett', 9 + r + 1.5, 10)!;
    play(m, 0, 'pfeilhagel', 9, 10);
    run(m, cfg.cardById.pfeilhagel.spell!.delay + 0.1);
    expect(bat.alive).toBe(false);
    expect(skel.alive).toBe(false);
    expect(out.alive).toBe(true);
  });
});

describe('Stufe 8: Kartenlevel der neuen Karten', () => {
  it('Upgrade mit Münzen und Kosten wie bei bestehenden Karten', () => {
    const p = new Progression(new MemoryKV(), allCards);
    p.data.coins = 1_000_000;
    for (const id of NEW_CARDS) {
      expect(p.level(id)).toBe(1);
      for (let l = 1; l < 10; l++) expect(upgradeCost(id, l)).toBe(upgradeCost('ritter', l));
      expect(p.upgrade(id)).toBe(true);
      expect(p.level(id)).toBe(2);
    }
  });

  it('Leben, Schaden und Absturzschaden steigen mit dem Level', () => {
    const f = levelFactors(5);
    for (const id of NEW_CARDS.filter((c) => cfg.cardById[c].type !== 'spell')) {
      const unit = cfg.cardById[id].unit!;
      const m = new Match({ mode: 'practice', playerDeck: cfg.balance.defaultDeck, seed: 3 });
      clearTowers(m);
      const a = m.spawnUnit(0, unit, 9, 22, { level: 1 })!;
      const b = m.spawnUnit(0, unit, 9, 24, { level: 5 })!;
      expect(b.maxHp).toBeCloseTo(a.maxHp * f.hp, 6);
      expect(b.damage).toBeCloseTo(a.damage * f.damage, 6);
      expect(b.targets).toBe(a.targets);
      const st = cardStatsAt(cfg.cardById[id], 5, cfg);
      expect(st.hp).toBe(Math.round(cfg.units[unit].hp * f.hp));
      if (a.deathDamage) expect(b.deathDamage!.damage).toBeCloseTo(a.deathDamage.damage * f.damage, 6);
    }
    const s = cfg.cardById.pfeilhagel.spell!;
    expect(scaledSpell(s, 5).damage).toBeCloseTo(s.damage * f.damage, 6);
    expect(scaledSpell(s, 5).radius).toBe(s.radius);
  });

  it('Kobolde und Koboldarmee zählen zur Einheiten-Obergrenze', () => {
    const m = newMatch();
    const max = cfg.balance.match.maxUnits;
    while (m.unitCount() < max - 3) m.spawnUnit(1, 'skelett', 9, 5);
    expect(play(m, 0, 'koboldarmee', 9, 24).ok).toBe(true);
    m.step(1 / 30);
    expect(m.unitCount()).toBeLessThanOrEqual(max);
    expect(play(m, 0, 'kobolde', 9, 24).ok).toBe(false);
  });
});

// ---------------------------------------------------------------- Konter-Simulationen

/**
 * Angreifer (Gegner) läuft auf den eigenen Wachturm zu. Kurz bevor er ankommt, wird der Konter
 * neben dem Turm ausgespielt. Ergebnis: Schaden an den eigenen Türmen.
 */
function towerLoss(attacker: string, counter: string | null, seed = 4): number {
  const m = new Match({ mode: 'practice', playerDeck: cfg.balance.defaultDeck, seed });
  const g = tower(m, 0, 'guard', 0);
  const mine = m.entities.filter((e) => e.kind === 'tower' && e.team === 0);
  const hp0 = mine.reduce((s, t) => s + t.hp, 0);
  const atk = spawnCard(m, 1, attacker, g.x, g.y - 11);
  let deployed = counter === null;
  for (let i = 0; i < 30 * 45 && !m.result; i++) {
    run(m, 1 / 30);
    if (!deployed && atk.some((e) => e.alive && Math.hypot(e.x - g.x, e.y - g.y) < 7)) {
      spawnCard(m, 0, counter!, g.x + 2.5, g.y + 1);
      deployed = true;
    }
    if (deployed && !m.entities.some((e) => e.team === 1 && e.alive && e.kind !== 'tower')) break;
  }
  return hp0 - mine.reduce((s, t) => s + Math.max(0, t.alive ? t.hp : 0), 0);
}

/** Konter senkt den Turmschaden deutlich (höchstens 75 % ohne Konter, über mehrere Seeds). */
function expectCounter(attacker: string, counter: string): void {
  let base = 0;
  let withC = 0;
  for (const seed of [4, 9, 13]) {
    base += towerLoss(attacker, null, seed);
    withC += towerLoss(attacker, counter, seed);
  }
  expect(base, `${attacker} ohne Konter`).toBeGreaterThan(0);
  expect(withC, `${counter} gegen ${attacker}`).toBeLessThanOrEqual(base * 0.75);
}

/** Direktes Duell ohne Türme: gewinnt die erste Karte? */
function duel(a: string, b: string, seed = 1): boolean {
  const m = new Match({ mode: 'practice', playerDeck: cfg.balance.defaultDeck, seed });
  clearTowers(m);
  // gleiche Bahn, damit sich beide Seiten an der Brücke treffen
  const A = spawnCard(m, 0, a, 3.5, 19);
  const B = spawnCard(m, 1, b, 3.5, 11);
  for (let i = 0; i < 30 * 40; i++) {
    run(m, 1 / 30);
    if (!A.some((e) => e.alive) || !B.some((e) => e.alive)) break;
  }
  return A.some((e) => e.alive) && !B.some((e) => e.alive);
}

describe('Stufe 8: Konter (Simulation)', () => {
  it('Skelettarmee schlägt Samurai und Riesenkobold im direkten Duell, Koboldarmee den Samurai', () => {
    for (const [swarm, big] of [['skelettarmee', 'samurai'], ['skelettarmee', 'riesenkobold'], ['koboldarmee', 'samurai']]) {
      const wins = [1, 2, 3].filter((s) => duel(swarm, big, s)).length;
      expect(wins, `${swarm} gegen ${big}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('Schwärme stoppen Samurai, Riesenkobold und Ballon am Turm', () => {
    for (const big of ['samurai', 'riesenkobold']) for (const sw of ['skelettarmee', 'koboldarmee']) expectCounter(big, sw);
    expectCounter('heissluftballon', 'fledermausschwarm');
  });

  it('Kanonenturm, Schildwache und Speerwerfer kontern den Sigma Rider', () => {
    for (const c of ['kanonenturm', 'schildwache', 'speerwerfer']) expectCounter('sigmarider', c);
  });

  it('Luftabwehr, Bogenschützinnen, Speerwerfer, Magier und Armbrustschütze kontern Ballon', () => {
    for (const c of ['luftabwehrturm', 'bogenschuetzinnen', 'speerwerfer', 'magier', 'armbrustschuetze']) expectCounter('heissluftballon', c);
  });

  it('Luftabwehr, Bogenschützinnen, Magier und Armbrustschütze kontern Greif und Drache', () => {
    for (const a of ['greif', 'drache'])
      for (const c of ['luftabwehrturm', 'bogenschuetzinnen', 'magier', 'armbrustschuetze']) expectCounter(a, c);
  });

  it('kein Neuzugang gewinnt jedes Duell gegen gleich teure Karten', () => {
    const troops = cfg.cards.filter((c) => c.type === 'troop' && c.unit && !c.drop);
    for (const id of NEW_CARDS.filter((c) => cfg.cardById[c].type === 'troop' && cfg.units[cfg.cardById[c].unit!].targets !== 'towers' && cfg.units[cfg.cardById[c].unit!].targets !== 'buildings')) {
      const c = cfg.cardById[id];
      const peers = troops.filter((o) => o.id !== id && Math.abs(o.cost - c.cost) <= 1);
      const wins = peers.filter((o) => duel(id, o.id, 2)).length;
      expect(wins, `${id}: ${wins}/${peers.length}`).toBeLessThan(peers.length);
    }
  });
});

// ---------------------------------------------------------------- Emotes

describe('Stufe 8: Emotes und Slots', () => {
  const chat = getChatConfig();

  it('mindestens 14 neue Emotes mit Figur, alle von Anfang an verfügbar', () => {
    expect(chat.emotes.length).toBeGreaterThanOrEqual(28);
    for (const e of chat.emotes) expect(EMOTES[e.id], e.id).toBeDefined();
    const bases = new Set(Object.values(EMOTES).map((e) => e.base));
    for (const b of ['sigmarider', 'samurai', 'heissluftballon', 'kobold', 'riesenkobold', 'greif', 'bogenschuetzin', 'schildwache', 'speerwerfer']) expect(bases.has(b), b).toBe(true);
    expect(chat.emoteSlots).toBe(8);
  });

  it('Standard sind die ersten 8 bisherigen Emotes', () => {
    const kv = new MemoryKV();
    const s = loadEmoteSlots(kv, chat);
    expect(s).toEqual(chat.emotes.slice(0, 8).map((e) => e.id));
    expect(s).toEqual(defaultEmoteSlots(chat));
    expect(s).toContain('koenig_weint');
  });

  it('Slots werden gespeichert und geladen', () => {
    const kv = new MemoryKV();
    let s = loadEmoteSlots(kv, chat);
    s = equipEmote(s, 2, 'samurai_klinge');
    s = equipEmote(s, 7, 'greif_kreischt');
    saveEmoteSlots(kv, s);
    expect(JSON.parse(kv.getItem(EMOTE_SLOTS_KEY)!)).toEqual(s);
    const again = loadEmoteSlots(kv, chat);
    expect(again).toEqual(s);
    expect(again[2]).toBe('samurai_klinge');
    expect(again[7]).toBe('greif_kreischt');
  });

  it('Tausch bei doppelter Belegung', () => {
    const s = defaultEmoteSlots(chat);
    const t = equipEmote(s, 0, s[5]);
    expect(t[0]).toBe(s[5]);
    expect(t[5]).toBe(s[0]);
    expect(new Set(t).size).toBe(8);
    // gleiches Emote in denselben Slot: nichts ändert sich
    expect(equipEmote(s, 3, s[3])).toEqual(s);
  });

  it('kaputte oder veraltete Speicherdaten werden repariert', () => {
    const kv = new MemoryKV();
    kv.setItem(EMOTE_SLOTS_KEY, '{kaputt');
    expect(loadEmoteSlots(kv, chat)).toEqual(defaultEmoteSlots(chat));
    const fixed = normalizeEmoteSlots(['geist_buh', 'gibtsnicht', 'geist_buh', 42], chat);
    expect(fixed).toHaveLength(8);
    expect(fixed[0]).toBe('geist_buh');
    expect(new Set(fixed).size).toBe(8);
    for (const id of fixed) expect(chat.emotes.some((e) => e.id === id)).toBe(true);
  });

  it('das Match-Panel zeigt nur die ausgerüsteten Emotes', () => {
    const slots = equipEmote(defaultEmoteSlots(chat), 1, 'ballon_bombe');
    const L = panelLayout({ emotes: equippedEmotes(chat, slots), messages: chat.messages });
    expect(L.emotes.map((c) => c.id)).toEqual(slots);
    expect(L.emotes.map((c) => c.id)).not.toContain('koenig_wuetend');
    expect(L.messages).toHaveLength(chat.messages.length);
  });

  it('Bot-Reaktionen dürfen auch nicht ausgerüstete Emotes nutzen', () => {
    const slots = new Set(defaultEmoteSlots(chat));
    const used = new Set(Object.values(chat.bot.personalities).flatMap((p) => [p.start, p.towerTaken, p.towerLost, p.manaLead, p.defenseLost, p.reply, p.endWin, p.endLoss].flat()));
    expect([...used].some((id) => chat.emotes.some((e) => e.id === id) && !slots.has(id))).toBe(true);
  });
});
