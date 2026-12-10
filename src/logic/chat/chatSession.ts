// Chat eines Matches ohne Darstellung: Spam-Schutz, eine Blase pro Seite, Stummschaltung, Bot-Reaktionen.
// Rein kosmetisch: liest nur Match-Ereignisse und Mana-Werte, verändert nichts am Match und nutzt einen
// eigenen Zufallsgenerator (der Zufall des Matches und des Bots bleibt unberührt).
import { Rng } from '../rng';
import type { MatchEvent } from '../match';
import type { Team } from '../types';
import { chatItem, getChatConfig, personalityIds, type BotTrigger, type ChatConfig, type ChatItem, type PersonalityDef } from './chatConfig';

/** Abklingzeit und Höchstzahl von Sendungen in einem Zeitfenster. */
export class ChatLimiter {
  private sent: number[] = [];
  private last = -Infinity;

  constructor(
    readonly cooldown: number,
    readonly max: number,
    readonly window: number,
  ) {}

  canSend(t: number): boolean {
    return this.blockedFor(t) <= 0;
  }

  /** Sekunden bis zur nächsten erlaubten Sendung (0 = jetzt möglich). */
  blockedFor(t: number): number {
    const cd = this.last + this.cooldown - t;
    const recent = this.sent.filter((s) => s > t - this.window);
    const burst = recent.length >= this.max ? recent[recent.length - this.max] + this.window - t : 0;
    return Math.max(0, cd, burst);
  }

  /** Anteil der laufenden Abklingzeit (1 = gerade gesendet, 0 = bereit) – für die Füllanzeige. */
  progress(t: number): number {
    const b = this.blockedFor(t);
    if (b <= 0) return 0;
    const total = Math.max(this.cooldown, b);
    return Math.min(1, b / total);
  }

  /** Sendet, falls erlaubt. */
  trySend(t: number): boolean {
    if (!this.canSend(t)) return false;
    this.last = t;
    this.sent.push(t);
    if (this.sent.length > 32) this.sent.splice(0, this.sent.length - 32);
    return true;
  }
}

/** Eine sichtbare Blase. */
export interface Bubble {
  side: Team;
  item: ChatItem;
  /** Startzeit */
  t: number;
  /** fortlaufende Nummer (neue Blase = neue Nummer) */
  serial: number;
}

/** Je Seite höchstens eine Blase; eine neue ersetzt die alte sofort. */
export class BubbleSlots {
  private slots: [Bubble | null, Bubble | null] = [null, null];
  private serial = 0;

  constructor(readonly duration: number) {}

  show(side: Team, item: ChatItem, t: number): Bubble {
    const b = { side, item, t, serial: ++this.serial };
    this.slots[side] = b;
    return b;
  }

  /** Aktive Blase einer Seite (abgelaufene verschwinden). */
  active(side: Team, t: number): Bubble | null {
    const b = this.slots[side];
    if (b && t - b.t >= this.duration) this.slots[side] = null;
    return this.slots[side];
  }

  clear(side: Team): void {
    this.slots[side] = null;
  }

  count(t: number): number {
    return (this.active(0, t) ? 1 : 0) + (this.active(1, t) ? 1 : 0);
  }
}

/** Persönlichkeit eines Bots: aus der festen Bot-id (Bot-Pool) oder zufällig pro Match. */
export function personalityFor(botId: string | null, rng: Rng, c: ChatConfig = getChatConfig()): string {
  const ids = personalityIds(c);
  if (!botId) return rng.pick(ids);
  let h = 2166136261;
  for (let i = 0; i < botId.length; i++) h = Math.imul(h ^ botId.charCodeAt(i), 16777619);
  return ids[(h >>> 0) % ids.length];
}

export interface ChatOptions {
  /** Spielt ein Bot-Gegner? (nicht im Übungsmodus und nicht bei den Überlebens-Wellen) */
  botOpponent: boolean;
  /** Einstellung "Bot-Reaktionen" */
  botReactions: boolean;
  /** Einstellung "Emotes und Nachrichten des Gegners anzeigen" */
  showOpponent: boolean;
  personality?: string;
  botId?: string | null;
  seed?: number;
}

/** Nur lesende Sicht auf das Match für die Bot-Reaktionen. */
export interface MatchView {
  time: number;
  /** Mana beider Seiten */
  mana: [number, number];
  /** ids der Türme je Team (für "verlorene Verteidigung") */
  towerTeam: (id: number) => Team | null;
}

/**
 * Chat eines Matches. Der Spieler ist Seite 0, der Gegner Seite 1.
 * Die Zeit wird vom Aufrufer vorgegeben (Sekunden seit Matchbeginn bzw. Echtzeit), damit alles testbar bleibt.
 */
export class ChatSession {
  readonly cfg: ChatConfig;
  readonly player: ChatLimiter;
  readonly bot: ChatLimiter;
  readonly bubbles: BubbleSlots;
  /** Stumm-Symbol im Panel: Gegner für dieses Match ausblenden */
  muted = false;
  readonly personality: string;
  /** Anzahl der Bot-Reaktionen in diesem Match */
  botSent = 0;
  private readonly rng: Rng;
  private pending: { at: number; item: ChatItem; trigger: BotTrigger }[] = [];
  private lastTrigger: Partial<Record<BotTrigger, number>> = {};
  private towerDamage: { t: number; amount: number }[] = [];
  private started = false;
  private ended = false;

  constructor(
    readonly opts: ChatOptions,
    cfg: ChatConfig = getChatConfig(),
  ) {
    this.cfg = cfg;
    this.player = new ChatLimiter(cfg.cooldown, cfg.burst.max, cfg.burst.window);
    this.bot = new ChatLimiter(cfg.cooldown, cfg.burst.max, cfg.burst.window);
    this.bubbles = new BubbleSlots(cfg.bubble.duration);
    this.rng = new Rng(opts.seed ?? Math.floor(Math.random() * 1e9));
    this.personality = opts.personality ?? personalityFor(opts.botId ?? null, this.rng, cfg);
  }

  /** Werden Gegner-Sendungen angezeigt? */
  get opponentVisible(): boolean {
    return this.opts.showOpponent && !this.muted;
  }

  /** Reagiert der Bot überhaupt? */
  get botActive(): boolean {
    return this.opts.botOpponent && this.opts.botReactions;
  }

  /** Spieler sendet ein Emote oder eine Nachricht. false = Abklingzeit oder Spam-Schutz. */
  send(item: ChatItem, t: number): Bubble | null {
    if (!this.player.trySend(t)) return null;
    const b = this.bubbles.show(0, item, t);
    // manchmal antwortet der Bot
    this.trigger('reply', t);
    return b;
  }

  /** Gegner zeigt etwas an (vom Bot). Ausgeblendet: nichts erscheint. */
  private opponentShows(item: ChatItem, t: number): Bubble | null {
    if (!this.opponentVisible) return null;
    return this.bubbles.show(1, item, t);
  }

  /** Match-Ereignisse auswerten (Bot-Reaktionen) und fällige Reaktionen ausgeben. */
  update(t: number, events: MatchEvent[], view: MatchView): void {
    if (!this.started) {
      this.started = true;
      this.trigger('start', t);
    }
    for (const ev of events) {
      if (ev.type === 'towerDestroyed') this.trigger(ev.team === 0 ? 'towerTaken' : 'towerLost', t);
      else if (ev.type === 'hit' && view.towerTeam(ev.id) === 1) {
        this.towerDamage.push({ t, amount: ev.amount });
      } else if (ev.type === 'matchEnd') this.ended = true;
    }
    // verlorene Verteidigung: viel Schaden an Bot-Türmen in kurzer Zeit
    const w = this.cfg.bot.defenseWindow;
    this.towerDamage = this.towerDamage.filter((d) => d.t > t - w);
    const dmg = this.towerDamage.reduce((s, d) => s + d.amount, 0);
    if (dmg >= this.cfg.bot.defenseDamage) {
      this.towerDamage = [];
      this.trigger('defenseLost', t);
    }
    // großer Mana-Vorteil
    if (view.mana[1] - view.mana[0] >= this.cfg.bot.manaLead) this.trigger('manaLead', t);
    this.flush(t);
  }

  /** Matchende: Bot sagt (meist) "Good Game" oder "Well Played" – sofort, ohne Verzögerung. */
  end(winner: Team | null, t: number): Bubble | null {
    if (!this.botActive) return null;
    const p = this.personalityDef();
    const list = winner === 1 ? p.endWin : p.endLoss;
    if (!list.length || this.botSent >= this.cfg.bot.maxPerMatch + 1) return null;
    if (!this.rng.chance(Math.min(1, this.cfg.bot.chance.end * Math.max(0.6, p.talk)))) return null;
    const item = chatItem(this.rng.pick(list), this.cfg);
    if (!item || !this.bot.trySend(t)) return null;
    this.botSent++;
    return this.opponentShows(item, t);
  }

  personalityDef(): PersonalityDef {
    return this.cfg.bot.personalities[this.personality];
  }

  private trigger(kind: BotTrigger, t: number): void {
    if (!this.botActive || this.ended || kind === 'end') return;
    if (this.botSent + this.pending.length >= this.cfg.bot.maxPerMatch) return;
    const gap = (this.cfg.bot.minGap as Record<string, number>)[kind] ?? 0;
    const last = this.lastTrigger[kind];
    if (last !== undefined && t - last < gap) return;
    this.lastTrigger[kind] = t;
    const p = this.personalityDef();
    if (!this.rng.chance(Math.min(1, this.cfg.bot.chance[kind] * p.talk))) return;
    const list = p[kind as keyof PersonalityDef] as string[];
    if (!list?.length) return;
    const item = chatItem(this.rng.pick(list), this.cfg);
    if (!item) return;
    const [d0, d1] = this.cfg.bot.reactionDelay;
    // nur eine wartende Reaktion
    if (this.pending.length) return;
    this.pending.push({ at: t + this.rng.range(d0, d1), item, trigger: kind });
  }

  private flush(t: number): void {
    if (!this.pending.length || this.pending[0].at > t) return;
    const p = this.pending.shift()!;
    // Bot hält sich an dieselbe Abklingzeit wie der Spieler; sonst entfällt die Reaktion
    if (!this.bot.trySend(t)) return;
    this.botSent++;
    this.opponentShows(p.item, t);
  }
}
