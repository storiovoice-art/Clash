// Überlebens-Wellen: erzeugt immer stärkere Gegnerwellen auf der oberen Seite.
import type { Match } from './match';
import type { SurvivalDef } from './types';
import { survivalWaveLevel } from './progress/botLevels';

export class WaveDirector {
  wave = 0; // Nummer der zuletzt gestarteten Welle
  cleared = 0; // vollständig besiegte Wellen (= Highscore)
  timer: number;
  private waveAge = 0;
  private alive = new Map<number, boolean>();

  constructor(
    private match: Match,
    private def: SurvivalDef,
  ) {
    this.timer = def.firstWaveDelay;
  }

  /** Budget (Mana-Wert) einer Welle. */
  static budgetFor(def: SurvivalDef, wave: number): number {
    return def.budgetBase + def.budgetPerWave * (wave - 1);
  }

  update(dt: number): void {
    this.waveAge += dt;
    // Erledigte Wellen zählen
    for (const [id, open] of this.alive) {
      if (!open) continue;
      const any = this.match.entities.some((e) => e.alive && e.waveId === id);
      if (!any) {
        this.alive.set(id, false);
        this.cleared++;
      }
    }
    const openWaves = [...this.alive.values()].filter(Boolean).length;
    if (openWaves === 0 && this.wave > 0 && this.timer > this.def.breakBetweenWaves) {
      this.timer = this.def.breakBetweenWaves;
    }
    this.timer -= dt;
    if (this.timer <= 0 || (openWaves > 0 && this.waveAge >= this.def.maxWaveDuration)) {
      this.startWave();
    }
  }

  get nextWaveIn(): number {
    return Math.max(0, this.timer);
  }

  startWave(): void {
    const m0 = this.match;
    // Feld voll (Obergrenze gleichzeitiger Einheiten): Welle kurz zurückhalten statt sie leer zu zählen
    if (m0.unitCount() >= m0.config.balance.match.maxUnits) {
      this.timer = 1;
      this.waveAge = 0;
      return;
    }
    this.wave++;
    this.waveAge = 0;
    this.timer = this.def.maxWaveDuration;
    const w = this.wave;
    const m = this.match;
    const cfg = m.config;
    const hpScale = 1 + this.def.hpScalePerWave * (w - 1);
    const dmgScale = 1 + this.def.damageScalePerWave * (w - 1);
    let budget = WaveDirector.budgetFor(this.def, w);
    const picks: string[] = [];
    if (this.def.bossEvery > 0 && w % this.def.bossEvery === 0) {
      picks.push(this.def.bossCard);
      budget -= cfg.cardById[this.def.bossCard].cost;
    }
    let guard = 50;
    while (budget > 0 && guard-- > 0) {
      const pool = w >= this.def.lateFromWave ? [...this.def.unitPool, ...this.def.lateUnitPool] : this.def.unitPool;
      const options = pool.filter((id) => {
        const c = cfg.cardById[id];
        return c.type !== 'spell' && c.cost <= budget;
      });
      if (!options.length) break;
      const id = m.rng.pick(options);
      picks.push(id);
      budget -= cfg.cardById[id].cost;
    }
    if (!picks.length) picks.push('skelett');
    this.alive.set(w, true);
    m.events.push({ type: 'waveStart', wave: w });
    picks.forEach((id, i) => {
      const card = cfg.cardById[id];
      const lane = m.rng.int(2);
      const bx = m.arena.bridges[lane].x;
      const x = Math.min(m.arena.width - 1, Math.max(1, bx + m.rng.range(-1.5, 1.5)));
      const y = 1.5 + (i % 4) * 1.2;
      m.spawnFormation(1, card.unit!, card.count ?? 1, x, y, { hpScale, dmgScale, waveId: w, deployDelay: 0.6, level: m.waveLevels ? survivalWaveLevel(w) : 1, cardId: id });
    });
  }
}
