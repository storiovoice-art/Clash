// Geometrie der Arena: Fluss, Brücken, Bahnen, gültige Platzierung, Wegfindung.
import type { Balance, BridgeDef, CardDef, PlacementRule, Team, Vec } from './types';

/** Platzierungsregel einer Karte (Zauber: überall). */
export function placementOf(card: CardDef): PlacementRule | 'spell' {
  if (card.type === 'spell') return 'spell';
  return card.placement ?? 'own';
}

export type Side = 'bottom' | 'top' | 'river';

export class Arena {
  readonly width: number;
  readonly height: number;
  readonly riverTop: number;
  readonly riverBottom: number;
  readonly bridges: BridgeDef[];
  readonly margin: number;

  constructor(balance: Balance) {
    const a = balance.arena;
    this.width = a.width;
    this.height = a.height;
    this.riverTop = a.riverTop;
    this.riverBottom = a.riverBottom;
    this.bridges = a.bridges;
    this.margin = a.placementMargin;
  }

  get centerY(): number {
    return (this.riverTop + this.riverBottom) / 2;
  }

  /** Spiegelt eine y-Koordinate (Spieler- <-> Gegnerseite). */
  mirrorY(y: number): number {
    return this.height - y;
  }

  /** Rechnet eine Position aus Sicht von team so um, dass die eigene Seite unten liegt. */
  toLocal(p: Vec, team: Team): Vec {
    return team === 0 ? { x: p.x, y: p.y } : { x: p.x, y: this.mirrorY(p.y) };
  }

  fromLocal(p: Vec, team: Team): Vec {
    return this.toLocal(p, team);
  }

  sideOf(y: number): Side {
    if (y >= this.riverBottom) return 'bottom';
    if (y <= this.riverTop) return 'top';
    return 'river';
  }

  teamSide(team: Team): Side {
    return team === 0 ? 'bottom' : 'top';
  }

  /** Bahn (0 = links, 1 = rechts) zu einer x-Position. */
  laneOf(x: number): 0 | 1 {
    return x < this.width / 2 ? 0 : 1;
  }

  bridgeAt(x: number, slack = 0): BridgeDef | null {
    for (const b of this.bridges) if (Math.abs(x - b.x) <= b.halfWidth + slack) return b;
    return null;
  }

  /** Brücke mit dem kürzesten Umweg zwischen zwei x-Positionen. */
  chooseBridge(fromX: number, toX: number): BridgeDef {
    let best = this.bridges[0];
    let bestCost = Infinity;
    for (const b of this.bridges) {
      const cost = Math.abs(fromX - b.x) + Math.abs(b.x - toX);
      if (cost < bestCost) {
        bestCost = cost;
        best = b;
      }
    }
    return best;
  }

  /** Gültiger Platzierungsbereich (eigene Hälfte) als Rechteck. */
  placementRect(team: Team): { x0: number; x1: number; y0: number; y1: number } {
    const m = this.margin;
    if (team === 0) return { x0: m, x1: this.width - m, y0: this.riverBottom + m, y1: this.height - m };
    return { x0: m, x1: this.width - m, y0: m, y1: this.riverTop - m };
  }

  /** Liegt der Punkt im Fluss (Brücken zählen nicht als Fluss)? */
  inRiver(x: number, y: number): boolean {
    return y > this.riverTop && y < this.riverBottom && !this.bridgeAt(x);
  }

  /** Ganzes Feld mit Rand (für Karten mit Platzierung 'anywhere'). */
  fieldRect(): { x0: number; x1: number; y0: number; y1: number } {
    const m = this.margin;
    return { x0: m, x1: this.width - m, y0: m, y1: this.height - m };
  }

  /** Prüft nur die Geometrie (Hälfte, Feld, Fluss). Türme prüft Match.isValidPlacement. */
  isValidPlacement(team: Team, card: CardDef, x: number, y: number): boolean {
    const rule = placementOf(card);
    if (rule === 'spell') {
      return x >= 0 && x <= this.width && y >= 0 && y <= this.height;
    }
    if (rule === 'anywhere') {
      const r = this.fieldRect();
      return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && !this.inRiver(x, y);
    }
    const r = this.placementRect(team);
    return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
  }

  /** Klemmt eine Position in den gültigen Bereich (für Bots). */
  clampPlacement(team: Team, card: CardDef, p: Vec): Vec {
    const rule = placementOf(card);
    if (rule === 'spell') {
      return { x: clamp(p.x, 0, this.width), y: clamp(p.y, 0, this.height) };
    }
    if (rule === 'anywhere') {
      const r = this.fieldRect();
      const q = { x: clamp(p.x, r.x0, r.x1), y: clamp(p.y, r.y0, r.y1) };
      if (this.inRiver(q.x, q.y)) q.y = q.y < this.centerY ? this.riverTop - 0.05 : this.riverBottom + 0.05;
      return q;
    }
    const r = this.placementRect(team);
    return { x: clamp(p.x, r.x0, r.x1), y: clamp(p.y, r.y0, r.y1) };
  }

  /**
   * Nächster Wegpunkt für eine Bodeneinheit auf dem Weg zu dest.
   * Bodeneinheiten dürfen den Fluss nur über die Brücken queren.
   */
  waypoint(pos: Vec, dest: Vec, flying: boolean, radius: number): Vec {
    if (flying) return dest;
    const uSide = this.sideOf(pos.y);
    let tSide = this.sideOf(dest.y);
    if (tSide === 'river') {
      // Ziel steht auf einer Brücke: direkt hin, wenn wir auf derselben Brücke ausgerichtet sind.
      const b = this.bridgeAt(dest.x);
      if (b && Math.abs(pos.x - b.x) <= b.halfWidth) return dest;
      if (uSide !== 'river') {
        const bb = b ?? this.chooseBridge(pos.x, dest.x);
        return { x: bb.x, y: uSide === 'bottom' ? this.riverBottom + 0.3 : this.riverTop - 0.3 };
      }
      tSide = dest.y < this.centerY ? 'top' : 'bottom';
    }
    if (uSide === tSide) return dest;

    const goingUp = dest.y < pos.y;
    const farEdge = goingUp ? this.riverTop - 0.35 : this.riverBottom + 0.35;
    if (uSide === 'river') {
      const b = this.bridgeAt(pos.x, 0.5) ?? this.chooseBridge(pos.x, dest.x);
      const inner = Math.max(0.05, b.halfWidth - radius);
      return { x: clamp(pos.x, b.x - inner, b.x + inner), y: farEdge };
    }
    const b = this.chooseBridge(pos.x, dest.x);
    const inner = Math.max(0.05, b.halfWidth - radius);
    if (Math.abs(pos.x - b.x) <= inner) {
      return { x: pos.x, y: farEdge };
    }
    const nearEdge = uSide === 'bottom' ? this.riverBottom + 0.3 : this.riverTop - 0.3;
    return { x: b.x, y: nearEdge };
  }

  /** Schiebt Bodeneinheiten aus dem Wasser und hält alle Einheiten im Feld. */
  constrain(p: Vec, radius: number, flying: boolean): void {
    p.x = clamp(p.x, radius, this.width - radius);
    p.y = clamp(p.y, radius, this.height - radius);
    if (flying) return;
    if (p.y > this.riverTop && p.y < this.riverBottom) {
      const b = this.bridgeAt(p.x);
      if (b) {
        const inner = Math.max(0.05, b.halfWidth - radius * 0.6);
        p.x = clamp(p.x, b.x - inner, b.x + inner);
      } else {
        p.y = p.y < this.centerY ? this.riverTop : this.riverBottom;
      }
    }
  }
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
