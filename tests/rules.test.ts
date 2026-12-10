import { clearTowers, newMatch, run, setHand, tower } from './helpers';

describe('Ausspielen', () => {
  it('Karte kostet Mana und spawnt Einheiten', () => {
    const m = newMatch();
    setHand(m, 0, ['skelettarmee', 'ritter', 'drache', 'skelett']);
    m.players[0].mana.value = 5;
    expect(m.playCard(0, 0, 9, 22).ok).toBe(true);
    expect(m.players[0].mana.value).toBeCloseTo(2, 5);
    expect(m.entities.filter((e) => e.defId === 'skelett' && e.team === 0)).toHaveLength(10);
  });

  it('zu wenig Mana verhindert das Ausspielen', () => {
    const m = newMatch();
    setHand(m, 0, ['drache', 'ritter', 'skelett', 'skelettarmee']);
    m.players[0].mana.value = 3;
    expect(m.playCard(0, 0, 9, 22)).toEqual({ ok: false, reason: 'mana' });
  });

  it('Truppen nur auf der eigenen Hälfte, Zauber überall', () => {
    const m = newMatch();
    setHand(m, 0, ['ritter', 'flammentopf', 'skelett', 'skelettarmee']);
    m.players[0].mana.value = 10;
    expect(m.playCard(0, 0, 9, 10)).toEqual({ ok: false, reason: 'placement' });
    expect(m.playCard(0, 0, 9, 15)).toEqual({ ok: false, reason: 'placement' });
    setHand(m, 1, ['ritter', 'skelett', 'drache', 'skelettarmee']);
    m.players[1].mana.value = 10;
    expect(m.playCard(1, 0, 9, 20).ok).toBe(false);
    expect(m.playCard(1, 0, 9, 10).ok).toBe(true);
    expect(m.playCard(0, 1, 9, 5).ok).toBe(true);
  });

  it('Einheitenlimit wird eingehalten', () => {
    const m = newMatch();
    for (let i = 0; i < 80; i++) m.spawnUnit(0, 'skelett', 2 + (i % 14), 20 + (i % 8));
    expect(m.unitCount()).toBe(m.config.balance.match.maxUnits);
  });
});

describe('Sieg-Regeln', () => {
  it('Thronturm zerstört = sofortiger Sieg', () => {
    const m = newMatch();
    m.damageEntity(tower(m, 1, 'throne'), 999999, 0);
    expect(m.result?.winner).toBe(0);
    expect(m.result?.reason).toBe('throne');
    expect(m.result?.crowns[0]).toBe(3);
  });

  it('nach Ablauf gewinnt, wer mehr Türme zerstört hat', () => {
    const m = newMatch();
    m.damageEntity(tower(m, 0, 'guard', 1), 999999, 1);
    run(m, m.duration + 1);
    expect(m.result?.winner).toBe(1);
    expect(m.result?.reason).toBe('crowns');
  });

  it('bei Gleichstand folgt Verlängerung, erster zerstörter Turm gewinnt', () => {
    const m = newMatch();
    clearTowers(m); // ohne Türme passiert nichts – Türme neu holen geht nicht, deshalb eigenes Match:
    const n = newMatch();
    run(n, n.duration + 0.1);
    expect(n.result).toBeNull();
    expect(n.phase).toBe('overtime');
    n.damageEntity(tower(n, 0, 'guard', 0), 999999, 1);
    expect(n.result?.winner).toBe(1);
    expect(n.result?.reason).toBe('overtime');
    void m;
  });

  it('nach der Verlängerung entscheiden die Gesamt-Turmlebenspunkte', () => {
    const m = newMatch();
    tower(m, 0, 'guard', 0).hp -= 100;
    tower(m, 1, 'guard', 1).hp -= 300;
    run(m, m.duration + m.config.balance.match.overtimeSeconds + 1);
    expect(m.result?.winner).toBe(0);
    expect(m.result?.reason).toBe('towerHp');
  });

  it('exakter Gleichstand ist ein Unentschieden', () => {
    const m = newMatch();
    run(m, m.duration + m.config.balance.match.overtimeSeconds + 1);
    expect(m.result?.winner).toBeNull();
    expect(m.result?.reason).toBe('draw');
  });

  it('Aufgeben = Niederlage', () => {
    const m = newMatch();
    m.surrender(0);
    expect(m.result?.winner).toBe(1);
  });

  it('Übungsmodus hat kein Zeitlimit', () => {
    const m = newMatch('practice');
    run(m, 400);
    expect(m.result).toBeNull();
    expect(m.timeRemaining).toBe(Infinity);
  });

  it('Überlebens-Wellen: Wellen starten und enden mit dem Thronturm', () => {
    const m = newMatch('survival');
    expect(m.towers(1)).toHaveLength(0);
    run(m, 12);
    expect(m.waves!.wave).toBeGreaterThanOrEqual(1);
    expect(m.entities.some((e) => e.team === 1 && e.kind === 'unit')).toBe(true);
    m.damageEntity(tower(m, 0, 'throne'), 999999, 1);
    expect(m.result?.reason).toBe('survival');
    expect(m.result?.wavesSurvived).toBeDefined();
  });
});
