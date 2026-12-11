// Tests für die neuen Karten und Mechaniken: Platzierungsregeln, Geist, Zustände,
// Gräber, Magier/Hexe und Konter-Beziehungen (Simulation).
import { effectiveDamage, effectiveSpeed, isHittable, isTargetable, type Entity } from '../src/logic/combat';
import type { Match } from '../src/logic/match';
import type { Team } from '../src/logic/types';
import { cfg, clearTowers, newMatch, run, setHand, tower } from './helpers';

const card = (id: string) => cfg.cardById[id];
const units = (m: Match, id: string, team?: Team) => m.entities.filter((e) => e.defId === id && e.alive && (team === undefined || e.team === team));

/** Karte direkt ausspielen (genug Mana, Karte als erste in der Hand). */
function play(m: Match, team: Team, id: string, x: number, y: number) {
  setHand(m, team, [id, 'skelett', 'ritter', 'drache']);
  m.players[team].mana.value = 10;
  return m.playCard(team, 0, x, y);
}

describe('Platzierungsregeln', () => {
  it('Gegnerhälfte nur für Koboldfass, Gräber und Zauber', () => {
    const m = newMatch();
    for (const id of ['ritter', 'riese', 'magier', 'geist', 'rammbock', 'kanonenturm', 'fledermausschwarm']) {
      expect(m.isValidPlacement(0, card(id), 9, 9)).toBe(false);
    }
    for (const id of ['koboldfass', 'graeber', 'blitztrank', 'eistrank', 'wuttrank', 'klonzauber', 'flammentopf']) {
      expect(m.isValidPlacement(0, card(id), 9, 9)).toBe(true);
    }
    // Spiegelbildlich für den Gegner
    expect(m.isValidPlacement(1, card('graeber'), 9, 21)).toBe(true);
    expect(m.isValidPlacement(1, card('ritter'), 9, 21)).toBe(false);
  });

  it('Koboldfass und Gräber: direkt neben einen Turm, aber nicht auf Türme und nicht in den Fluss', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    for (const id of ['koboldfass', 'graeber']) {
      expect(m.isValidPlacement(0, card(id), g.x, g.y)).toBe(false); // auf dem Turm
      expect(m.isValidPlacement(0, card(id), g.x + g.radius + 0.6, g.y)).toBe(true); // direkt daneben
      expect(m.isValidPlacement(0, card(id), 9, 15)).toBe(false); // Fluss
      expect(m.isValidPlacement(0, card(id), 3.5, 15)).toBe(true); // Brücke
    }
    // Zauber dürfen überall hin, auch in den Fluss und auf Türme
    expect(m.isValidPlacement(0, card('blitztrank'), 9, 15)).toBe(true);
    expect(m.isValidPlacement(0, card('eistrank'), g.x, g.y)).toBe(true);
    // Gebäude nur auf der eigenen Hälfte
    expect(m.isValidPlacement(0, card('kanonenturm'), 9, 20)).toBe(true);
  });

  it('Koboldfass fliegt 1,3 bis 1,9 s und setzt 3 bis 4 Kobolde frei', () => {
    const m = newMatch();
    clearTowers(m);
    expect(play(m, 0, 'koboldfass', 4, 7).ok).toBe(true);
    expect(units(m, 'kobold')).toHaveLength(0);
    run(m, 1.25);
    expect(units(m, 'kobold')).toHaveLength(0);
    run(m, 0.95);
    const k = units(m, 'kobold', 0);
    expect(k.length).toBeGreaterThanOrEqual(3);
    expect(k.length).toBeLessThanOrEqual(4);
    for (const e of k) expect(Math.hypot(e.x - 4, e.y - 7)).toBeLessThan(1.5);
  });
});

describe('Geist', () => {
  it('wird bis zum ersten Turmangriff nicht als Ziel gewählt, danach schon', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    const ghost = m.spawnUnit(0, 'geist', g.x + 0.5, g.y + 5)!;
    const ritter = m.spawnUnit(1, 'ritter', g.x + 1, g.y + 4)!;
    expect(ghost.invisible).toBe(true);
    expect(isTargetable(ghost)).toBe(false);
    let seenTarget = false;
    let revealed = false;
    for (let i = 0; i < 30 * 12 && !revealed; i++) {
      run(m, 1 / 30);
      if (ritter.targetId === ghost.id || g.targetId === ghost.id) seenTarget = true;
      revealed = !ghost.invisible;
    }
    expect(seenTarget).toBe(false);
    expect(revealed).toBe(true);
    // erster Angriff galt dem Turm
    expect(g.hp).toBeLessThan(g.maxHp);
    // jetzt sichtbar und normal angreifbar
    run(m, 1.5);
    expect(isTargetable(ghost) || !ghost.alive).toBe(true);
    expect(ritter.targetId === ghost.id || g.targetId === ghost.id || !ghost.alive).toBe(true);
  });

  it('Flächenschaden trifft ihn trotzdem', () => {
    const m = newMatch();
    clearTowers(m);
    const ghost = m.spawnUnit(0, 'geist', 9, 22)!;
    const hp = ghost.hp;
    expect(play(m, 1, 'blitztrank', 9, 22).ok).toBe(true);
    run(m, 0.6);
    expect(ghost.hp).toBeLessThan(hp);
  });
});

describe('Zustände', () => {
  it('Einfrieren: keine Bewegung, kein Angriff, danach geht es weiter', () => {
    const m = newMatch();
    clearTowers(m);
    const r = m.spawnUnit(1, 'ritter', 9, 12)!;
    const s = m.spawnUnit(0, 'riese', 9, 13.5)!;
    run(m, 1.5);
    expect(play(m, 0, 'eistrank', 9, 12).ok).toBe(true);
    run(m, 0.45);
    expect(r.frozen).toBeGreaterThan(3);
    const x = r.x;
    const y = r.y;
    const hp = s.hp;
    run(m, 3);
    expect(r.x).toBeCloseTo(x, 5);
    expect(r.y).toBeCloseTo(y, 5);
    expect(s.hp).toBe(hp); // eingefrorener Ritter greift nicht an
    run(m, 2.5);
    expect(r.frozen).toBe(0);
    expect(s.hp).toBeLessThan(hp);
  });

  it('Einfrieren wirkt auch auf Türme und Gebäude', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    const c = m.spawnUnit(1, 'kanonenturm', g.x + 3, g.y + 2)!;
    expect(play(m, 0, 'eistrank', g.x + 1.5, g.y + 1).ok).toBe(true);
    run(m, 0.5);
    expect(g.frozen).toBeGreaterThan(0);
    expect(c.frozen).toBeGreaterThan(0);
  });

  it('Wut-Buff: schneller, schnellere Angriffe und mehr Schaden, nur für eigene Einheiten', () => {
    const m = newMatch();
    clearTowers(m);
    const own = m.spawnUnit(0, 'ritter', 9, 22)!;
    const foe = m.spawnUnit(1, 'ritter', 12, 22)!;
    const sp = card('wuttrank').spell!;
    const speed = effectiveSpeed(own);
    const dmg = effectiveDamage(own);
    expect(play(m, 0, 'wuttrank', 10.5, 22).ok).toBe(true);
    run(m, sp.delay + 0.1);
    expect(own.rage).toBeGreaterThan(0);
    expect(foe.rage).toBe(0);
    expect(effectiveSpeed(own)).toBeCloseTo(speed * sp.speedMultiplier!, 5);
    expect(effectiveDamage(own)).toBeCloseTo(dmg * sp.damageMultiplier!, 0);
    expect(own.rageRate).toBeCloseTo(sp.attackRateMultiplier!, 5);
  });

  it('Wut gewinnt das Duell gleicher Einheiten', () => {
    const m = newMatch();
    clearTowers(m);
    const own = m.spawnUnit(0, 'ritter', 9, 21)!;
    const foe = m.spawnUnit(1, 'ritter', 9, 19)!;
    expect(play(m, 0, 'wuttrank', 9, 20).ok).toBe(true);
    run(m, 15);
    expect(own.alive).toBe(true);
    expect(foe.alive).toBe(false);
  });

  it('Klon: Kopien mit verringertem Leben und gleichem Schaden, nicht doppelt klonbar', () => {
    const m = newMatch();
    clearTowers(m);
    const a = m.spawnUnit(0, 'ritter', 8, 24)!;
    const b = m.spawnUnit(0, 'magier', 10, 24)!;
    const bld = m.spawnUnit(0, 'kanonenturm', 9, 25.5)!;
    m.spawnUnit(1, 'ritter', 9, 24); // Gegner wird nicht geklont
    const factor = card('klonzauber').spell!.cloneHpFactor!;
    expect(factor).toBeCloseTo(0.2, 5);
    expect(play(m, 0, 'klonzauber', 9, 24).ok).toBe(true);
    run(m, card('klonzauber').spell!.delay + 0.05);
    const clones = m.entities.filter((e) => e.alive && e.clone);
    expect(clones).toHaveLength(2);
    for (const c of clones) {
      const src = c.defId === 'ritter' ? a : b;
      expect(c.team).toBe(0);
      expect(c.maxHp).toBeCloseTo(src.maxHp * factor, 5);
      expect(c.damage).toBe(src.damage);
    }
    expect(m.entities.filter((e) => e.defId === 'kanonenturm')).toHaveLength(1);
    expect(units(m, 'ritter', 1)).toHaveLength(1);
    void bld;
    // zweiter Klonzauber: nur die Originale werden kopiert, keine Kopien von Kopien
    expect(play(m, 0, 'klonzauber', 9, 24).ok).toBe(true);
    run(m, card('klonzauber').spell!.delay + 0.05);
    const all = m.entities.filter((e) => e.alive && e.clone);
    expect(all).toHaveLength(4);
    for (const c of all) expect(c.maxHp).toBeCloseTo((c.defId === 'ritter' ? a : b).maxHp * factor, 5);
  });

  it('Klone und Kobolde zählen zur Obergrenze', () => {
    const m = newMatch();
    clearTowers(m);
    const max = cfg.balance.match.maxUnits;
    for (let i = 0; m.unitCount() < max - 2; i++) m.spawnUnit(0, 'skelett', 2 + (i % 14), 20 + Math.floor(i / 14) * 0.8);
    // Koboldfass mit Platz für nur 2: es erscheinen nicht mehr Kobolde, als erlaubt
    expect(play(m, 0, 'koboldfass', 9, 8).ok).toBe(true);
    run(m, 2.3);
    expect(units(m, 'kobold', 0)).toHaveLength(2);
    expect(m.unitCount()).toBe(max);
    // Feld voll: Einheiten-Karten werden abgelehnt, Klone entstehen nicht über die Grenze hinaus
    expect(play(m, 0, 'ritter', 9, 22)).toEqual({ ok: false, reason: 'limit' });
    expect(play(m, 0, 'klonzauber', 6, 21).ok).toBe(true);
    run(m, 0.5);
    expect(m.unitCount()).toBe(max);
    expect(m.entities.filter((e) => e.clone)).toHaveLength(0);
  });

  it('Gift der Hexe wirkt über Zeit und verlangsamt leicht', () => {
    const m = newMatch();
    clearTowers(m);
    const h = m.spawnUnit(0, 'hexe', 9, 24)!;
    const r = m.spawnUnit(1, 'riese', 9, 20)!;
    const speed = effectiveSpeed(r);
    for (let i = 0; i < 30 * 6 && r.poisonTime <= 0; i++) run(m, 1 / 30);
    expect(r.poisonTime).toBeGreaterThan(0);
    expect(effectiveSpeed(r)).toBeLessThan(speed);
    void h;
  });
});

describe('Gräber', () => {
  it('ist ca. 1 s unter der Erde (nicht angreifbar, nicht zielbar) und kommt an der Zielstelle heraus', () => {
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    const x = g.x + g.radius + 1;
    const y = g.y + 0.5;
    expect(play(m, 0, 'graeber', x, y).ok).toBe(true);
    const d = units(m, 'graeber', 0)[0];
    expect(d.burrowTimer).toBeCloseTo(cfg.units.graeber.burrowTime!, 5);
    expect(isTargetable(d)).toBe(false);
    expect(isHittable(d)).toBe(false);
    // Flächenschaden trifft ihn unter der Erde nicht
    expect(play(m, 1, 'blitztrank', x, y).ok).toBe(true);
    run(m, 0.5);
    expect(d.hp).toBe(d.maxHp);
    expect(d.burrowTimer).toBeGreaterThan(0);
    const ev: string[] = [];
    for (let i = 0; i < 30; i++) {
      run(m, 1 / 30);
      for (const e of m.drainEvents()) ev.push(e.type);
    }
    expect(d.burrowTimer).toBe(0);
    expect(ev).toContain('emerge');
    expect(isTargetable(d)).toBe(true);
    expect(Math.hypot(d.x - x, d.y - y)).toBeLessThan(0.6);
    run(m, 3);
    expect(g.hp).toBeLessThan(g.maxHp);
  });
});

describe('Magier und Hexe', () => {
  it('Magier ist klar stärker als die Hexe (Schaden pro Sekunde, Leben, Kosten)', () => {
    const mg = cfg.units.magier;
    const hx = cfg.units.hexe;
    const dpsM = mg.damage / mg.attackSpeed;
    const dpsH = hx.damage / hx.attackSpeed + (hx.poison?.dps ?? 0);
    expect(dpsM).toBeGreaterThan(dpsH * 1.3);
    expect(mg.hp).toBeGreaterThan(hx.hp);
    expect(card('magier').cost).toBeGreaterThan(card('hexe').cost);
    expect(mg.splashRadius).toBeGreaterThan(hx.splashRadius);
  });

  it('Magier gewinnt das direkte Duell gegen die Hexe', () => {
    const m = newMatch();
    clearTowers(m);
    const a = m.spawnUnit(0, 'magier', 9, 22)!;
    const b = m.spawnUnit(1, 'hexe', 9, 16)!;
    run(m, 20);
    expect(a.alive).toBe(true);
    expect(b.alive).toBe(false);
  });
});

describe('Konter (Simulation)', () => {
  function duel(attacker: string, defenderCard: string, opts: { clear?: boolean } = {}) {
    const m = newMatch();
    if (opts.clear !== false) clearTowers(m);
    const big = m.spawnUnit(1, attacker, 9, 18)!;
    const c = card(defenderCard);
    m.spawnFormation(0, c.unit!, c.count ?? 1, 9, 22.5);
    run(m, 30);
    return { m, big };
  }

  it('Skelettarmee schlägt den Riesen oder setzt ihm stark zu', () => {
    const { big } = duel('riese', 'skelettarmee');
    expect(!big.alive || big.hp < big.maxHp * 0.35).toBe(true);
  });

  it('Skelettarmee schlägt das Schwarzskelett', () => {
    const { big } = duel('schwarzskelett', 'skelettarmee');
    expect(big.alive).toBe(false);
  });

  it('Blitztrank vernichtet Skelettarmee, Fledermausschwarm und Kobolde', () => {
    for (const id of ['skelettarmee', 'fledermausschwarm', 'koboldfass']) {
      const m = newMatch();
      clearTowers(m);
      const c = card(id);
      const list = m.spawnFormation(1, c.unit!, id === 'koboldfass' ? 4 : c.count ?? 1, 9, 10);
      expect(list.length).toBeGreaterThan(2);
      expect(play(m, 0, 'blitztrank', 9, 10).ok).toBe(true);
      run(m, card('blitztrank').spell!.delay + 0.1);
      expect(list.filter((e) => e.alive)).toHaveLength(0);
    }
  });

  it('Blitztrank ist gegen Türme deutlich schwächer', () => {
    const sp = card('blitztrank').spell!;
    expect(sp.towerDamageFactor).toBeLessThanOrEqual(0.5);
    const m = newMatch();
    const g = tower(m, 1, 'guard', 0);
    expect(play(m, 0, 'blitztrank', g.x, g.y).ok).toBe(true);
    run(m, sp.delay + 0.1);
    expect(g.maxHp - g.hp).toBeCloseTo(sp.damage * sp.towerDamageFactor, 0);
  });

  /** Angriff auf den linken Wachturm des Spielers; verteidigt nur vom Turm, optional mit Kanonenturm. */
  function towerDefense(attackerCard: string, withCannon: boolean): { towerLoss: number; attackersAlive: number } {
    const m = newMatch();
    const g = tower(m, 0, 'guard', 0);
    if (withCannon) m.spawnUnit(0, 'kanonenturm', g.x + 2.5, g.y - 3);
    const c = card(attackerCard);
    let list: Entity[];
    if (c.drop) {
      // Fass landet direkt neben dem Turm
      expect(play(m, 1, attackerCard, g.x + g.radius + 1.2, g.y - 1).ok).toBe(true);
      run(m, (c.dropFlight?.max ?? c.drop) + (c.dropFlight?.spawnDelay ?? 0) + 0.1);
      list = m.entities.filter((e) => e.team === 1 && e.kind === 'unit');
    } else if (c.placement === 'anywhere') {
      expect(play(m, 1, attackerCard, g.x + g.radius + 1.2, g.y - 1).ok).toBe(true);
      list = units(m, c.unit!, 1);
    } else {
      list = m.spawnFormation(1, c.unit!, c.count ?? 1, g.x, 16);
    }
    run(m, 40);
    return { towerLoss: g.maxHp - Math.max(0, g.hp), attackersAlive: list.filter((e) => e.alive).length };
  }

  it('Kanonenturm ist ein brauchbarer Konter gegen Gräber, Koboldfass, Geist und Rammbock', () => {
    for (const id of ['graeber', 'koboldfass', 'geist', 'rammbock']) {
      const without = towerDefense(id, false);
      const withC = towerDefense(id, true);
      // Der Angriff wird abgewehrt und der Turm verliert spürbar weniger Leben
      expect(withC.attackersAlive).toBe(0);
      expect(withC.towerLoss).toBeLessThan(without.towerLoss * 0.75 + 1);
    }
  });

  it('Schnelle Einheiten kontern Gräber, Kobolde, Geist und Rammbock', () => {
    for (const id of ['graeber', 'koboldfass', 'geist', 'rammbock']) {
      const m = newMatch();
      const g = tower(m, 0, 'guard', 0);
      const c = card(id);
      if (c.drop || c.placement === 'anywhere') {
        expect(play(m, 1, id, g.x + g.radius + 1.2, g.y - 1).ok).toBe(true);
        run(m, (c.dropFlight?.max ?? c.drop ?? 1) + (c.dropFlight?.spawnDelay ?? 0) + 0.2);
      } else m.spawnFormation(1, c.unit!, c.count ?? 1, g.x, 16);
      // sobald sichtbar: Skelettarmee daneben setzen
      for (let i = 0; i < 30 * 15 && m.entities.some((e) => e.team === 1 && e.kind === 'unit' && !isTargetable(e)); i++) run(m, 1 / 30);
      expect(play(m, 0, 'skelettarmee', g.x + 1.5, g.y - 2.5).ok).toBe(true);
      run(m, 20);
      expect(m.entities.filter((e) => e.team === 1 && e.kind === 'unit' && e.alive)).toHaveLength(0);
      expect(g.alive).toBe(true);
    }
  });
});
