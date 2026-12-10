// Emotes und Schnellchat: Spam-Schutz, Blasen, Einstellungen, Konfiguration, Bot-Reaktionen und
// der Nachweis, dass der Chat das Spiel nicht beeinflusst.
import { Bot } from '../src/logic/bot';
import { Match, type MatchEvent } from '../src/logic/match';
import type { ModeId } from '../src/logic/types';
import { getChatConfig, validateChatConfig, type ChatConfig } from '../src/logic/chat/chatConfig';
import { BubbleSlots, ChatLimiter, ChatSession, personalityFor, type ChatOptions } from '../src/logic/chat/chatSession';
import { CHAT_KEY, defaultChatSettings, loadChatSettings, saveChatSettings } from '../src/logic/chat/chatSettings';
import { panelLayout } from '../src/logic/chat/panelLayout';
import { Rng } from '../src/logic/rng';
import { EMOTES } from '../src/game/emotes/index';
import { cfg } from './helpers';

const chat = getChatConfig();

function memoryKv() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

const opts = (o: Partial<ChatOptions> = {}): ChatOptions => ({ botOpponent: true, botReactions: true, showOpponent: true, seed: 7, ...o });

/** Bot gegen Bot; optional läuft ein Chat mit (Spieler sendet regelmäßig). Liefert Ergebnis und Endzustand. */
function play(mode: ModeId, seed: number, withChat: ChatOptions | null, seconds = 400) {
  const m = new Match({ mode, playerDeck: cfg.balance.botDecks[seed % 3], seed });
  const bots = [new Bot(m, 0, 'medium', seed + 1)];
  if (m.modeDef.botActive) bots.push(new Bot(m, 1, 'hard', seed + 2));
  const session = withChat ? new ChatSession(withChat) : null;
  const ids = [...chat.emotes.map((e) => e.id), ...chat.messages.map((x) => x.id)];
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30 && !m.result; i++) {
    for (const b of bots) b.update(dt);
    m.step(dt);
    const ev: MatchEvent[] = m.drainEvents();
    for (const b of bots) b.onEvents(ev);
    if (session) {
      if (i % 200 === 0) {
        const id = ids[(i / 200) % ids.length];
        session.send({ kind: chat.emotes.some((e) => e.id === id) ? 'emote' : 'message', id }, m.time);
      }
      session.update(m.time, ev, {
        time: m.time,
        mana: [m.players[0].mana.value, m.players[1].mana.value],
        towerTeam: (id) => {
          const e = m.get(id);
          return e && e.kind === 'tower' ? e.team : null;
        },
      });
    }
  }
  if (session && m.result) session.end(m.result.winner, m.time);
  const state = m.entities.map((e) => `${e.id}:${e.kind}:${e.team}:${Math.round(e.hp * 100)}:${Math.round(e.x * 100)}:${Math.round(e.y * 100)}`).join('|');
  return { m, session, state };
}

describe('Chat: Abklingzeit und Spam-Schutz', () => {
  it('Abklingzeit 1,5 s', () => {
    const l = new ChatLimiter(chat.cooldown, chat.burst.max, chat.burst.window);
    expect(chat.cooldown).toBe(1.5);
    expect(l.trySend(0)).toBe(true);
    expect(l.trySend(1.0)).toBe(false);
    expect(l.blockedFor(1.0)).toBeCloseTo(0.5);
    expect(l.progress(0.75)).toBeCloseTo(0.5);
    expect(l.trySend(1.5)).toBe(true);
    expect(l.progress(3.1)).toBe(0);
  });

  it('höchstens 4 Sendungen in 15 s', () => {
    const l = new ChatLimiter(chat.cooldown, chat.burst.max, chat.burst.window);
    expect(chat.burst).toEqual({ max: 4, window: 15 });
    for (const t of [0, 2, 4, 6]) expect(l.trySend(t)).toBe(true);
    // fünfte Sendung erst, wenn die erste aus dem Fenster fällt
    expect(l.trySend(8)).toBe(false);
    expect(l.blockedFor(8)).toBeCloseTo(7);
    expect(l.progress(8)).toBe(1);
    expect(l.trySend(14.9)).toBe(false);
    expect(l.trySend(15.01)).toBe(true);
    expect(l.trySend(16.6)).toBe(false);
  });

  it('die Session nutzt den Spam-Schutz für den Spieler', () => {
    const s = new ChatSession(opts({ botOpponent: false }));
    const e = { kind: 'emote' as const, id: 'koenig_lacht' };
    expect(s.send(e, 0)).not.toBeNull();
    expect(s.send(e, 0.5)).toBeNull();
    let sent = 1;
    for (let t = 1.5; t < 15; t += 0.25) if (s.send(e, t)) sent++;
    expect(sent).toBe(4);
  });
});

describe('Chat: Blasen', () => {
  it('eine Blase pro Seite, die neue ersetzt die alte', () => {
    const b = new BubbleSlots(chat.bubble.duration);
    const first = b.show(0, { kind: 'message', id: 'gg' }, 0);
    const second = b.show(0, { kind: 'emote', id: 'geist_buh' }, 1);
    expect(b.active(0, 1.2)).toBe(second);
    expect(second.serial).not.toBe(first.serial);
    b.show(1, { kind: 'message', id: 'wp' }, 1);
    expect(b.count(1.5)).toBe(2);
    // nach etwa 2,5 s verschwindet sie
    expect(b.active(0, 1 + chat.bubble.duration + 0.01)).toBeNull();
  });

  it('Spieler links unten, Gegner rechts oben', () => {
    const { player, opponent, opponentArena } = chat.bubble;
    expect(player.x).toBeLessThan(360);
    expect(player.y).toBeGreaterThan(640);
    expect(opponent.x).toBeGreaterThan(360);
    expect(opponent.y).toBeLessThan(640);
    // Blasen bleiben über der Hand (Kartenbereich ab y 1052) und unter der Kopfleiste
    for (const a of [player, opponent, opponentArena]) {
      expect(a.y + chat.bubble.h / 2).toBeLessThan(1052);
      expect(a.y - chat.bubble.h / 2).toBeGreaterThan(56);
    }
  });
});

describe('Chat: Stumm und Einstellungen', () => {
  it('ausgeblendete Gegner-Emotes erscheinen nicht', () => {
    for (const o of [opts({ showOpponent: false }), opts()]) {
      const s = new ChatSession({ ...o, personality: 'frech' });
      if (o.showOpponent) s.muted = true;
      expect(s.opponentVisible).toBe(false);
      // Spiel mit vielen Auslösern: Bot reagiert, aber nichts wird angezeigt
      for (let t = 0; t < 60; t += 0.1) {
        s.update(t, t > 5 && t < 5.1 ? [{ type: 'towerDestroyed', team: 0, role: 'guard', x: 0, y: 0 }] : [], { time: t, mana: [0, 10], towerTeam: () => null });
        expect(s.bubbles.active(1, t)).toBeNull();
      }
      expect(s.end(1, 61)).toBeNull();
      expect(s.bubbles.active(1, 61)).toBeNull();
    }
  });

  it('Einstellungen werden gespeichert und richtig geladen', () => {
    const kv = memoryKv();
    expect(loadChatSettings(kv)).toEqual(defaultChatSettings());
    expect(defaultChatSettings()).toEqual({ showOpponent: true, botReactions: true, showButton: true });
    saveChatSettings(kv, { showOpponent: false, botReactions: false, showButton: true });
    expect(loadChatSettings(kv)).toEqual({ showOpponent: false, botReactions: false, showButton: true });
    kv.setItem(CHAT_KEY, '{kaputt');
    expect(loadChatSettings(kv)).toEqual(defaultChatSettings());
    kv.setItem(CHAT_KEY, JSON.stringify({ showButton: false }));
    expect(loadChatSettings(kv)).toEqual({ showOpponent: true, botReactions: true, showButton: false });
  });

  it('Bot-Reaktionen aus: der Bot sagt nichts', () => {
    const r = play('duel', 3, opts({ botReactions: false }));
    expect(r.session!.botSent).toBe(0);
  });
});

describe('Chat: Konfiguration', () => {
  it('lädt mindestens 14 Emotes und alle Nachrichten aus den Daten', () => {
    expect(validateChatConfig(chat, Object.keys(EMOTES))).toEqual([]);
    expect(chat.emotes.length).toBeGreaterThanOrEqual(14);
    expect(chat.messages.map((m) => m.text)).toEqual(['Good Game', 'Well Played', 'Oh, my bad!', 'Hahaha', 'Noob', 'Loser', 'Viel Glück!', 'Danke!', 'Nicht schlecht!', 'Revanche?']);
    for (const e of chat.emotes) {
      const d = EMOTES[e.id];
      expect(d, e.id).toBeDefined();
      expect(d.dur).toBeGreaterThanOrEqual(1.5);
      expect(d.dur).toBeLessThanOrEqual(2.5);
    }
  });

  it('ein neuer Eintrag erscheint im Panel', () => {
    const before = panelLayout(chat);
    const more: ChatConfig = {
      ...chat,
      emotes: [...chat.emotes, { id: 'test_emote', label: 'Test' }],
      messages: [...chat.messages, { id: 'test_msg', text: 'Test', category: 'test', color: '#ffffff' }],
    };
    const after = panelLayout(more);
    expect(after.emotes.map((c) => c.id)).toContain('test_emote');
    expect(after.messages.map((c) => c.id)).toContain('test_msg');
    expect(after.emotes.length).toBe(before.emotes.length + 1);
    // Zellen bleiben im Panel und überlappen nicht
    for (const list of [after.emotes, after.messages]) {
      for (const c of list) {
        expect(c.x - c.w / 2).toBeGreaterThanOrEqual(0);
        expect(c.x + c.w / 2).toBeLessThanOrEqual(after.w);
        expect(c.y + c.h / 2).toBeLessThanOrEqual(after.h);
      }
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true);
        }
    }
    expect(validateChatConfig({ ...more, emotes: [...more.emotes, { id: 'gg', label: 'doppelt' }] })).not.toEqual([]);
  });

  it('Persönlichkeit ist pro Bot fest, sonst zufällig', () => {
    const rng = new Rng(1);
    expect(personalityFor('bot_17', rng)).toBe(personalityFor('bot_17', new Rng(99)));
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) seen.add(personalityFor(null, rng));
    expect(seen.size).toBe(3);
  });
});

describe('Chat: Bot-Reaktionen', () => {
  it('keine Reaktionen im Übungsmodus und bei den Überlebens-Wellen', () => {
    for (const mode of ['practice', 'survival'] as ModeId[]) {
      const m = new Match({ mode, playerDeck: cfg.balance.defaultDeck, seed: 3 });
      // wie in BattleScene: kein Bot-Gegner in diesen Modi
      const botOpponent = m.modeDef.botActive && mode !== 'practice' && mode !== 'survival';
      const r = play(mode, 3, opts({ botOpponent }), 200);
      expect(r.session!.botSent, mode).toBe(0);
      expect(r.session!.bubbles.active(1, r.m.time)).toBeNull();
    }
  });

  it('in Bot-Matches begrenzt (etwa 3 bis 8 pro Match)', () => {
    const counts: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      for (const personality of ['freundlich', 'frech', 'still']) {
        const r = play('duel', seed, opts({ seed: seed * 31, personality }));
        expect(r.session!.botSent).toBeLessThanOrEqual(chat.bot.maxPerMatch + 1);
        counts.push(r.session!.botSent);
      }
    }
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    console.log('Bot-Reaktionen pro Match:', counts.join(' '), 'Schnitt', avg.toFixed(1));
    expect(avg).toBeGreaterThanOrEqual(3);
    expect(avg).toBeLessThanOrEqual(8);
  });

  it('Bot hält dieselbe Abklingzeit ein', () => {
    const s = new ChatSession(opts({ personality: 'frech', seed: 3 }));
    const shown: number[] = [];
    let serial = 0;
    for (let t = 0; t < 120; t += 0.05) {
      const ev: MatchEvent[] = Math.abs(t % 7) < 0.05 ? [{ type: 'towerDestroyed', team: 0, role: 'guard', x: 0, y: 0 }] : [];
      s.update(t, ev, { time: t, mana: [0, 10], towerTeam: () => null });
      const b = s.bubbles.active(1, t);
      if (b && b.serial !== serial) {
        serial = b.serial;
        shown.push(t);
      }
    }
    for (let i = 1; i < shown.length; i++) expect(shown[i] - shown[i - 1]).toBeGreaterThanOrEqual(chat.cooldown - 1e-9);
  });
});

describe('Chat: kein Einfluss auf das Spiel', () => {
  it('gleicher Seed ergibt mit und ohne Emotes genau dasselbe Ergebnis', () => {
    for (const seed of [4, 9]) {
      const a = play('duel', seed, null);
      const b = play('duel', seed, opts({ seed: 1234 }));
      const c = play('duel', seed, opts({ seed: 99, personality: 'frech', showOpponent: false }));
      expect(b.m.result).toEqual(a.m.result);
      expect(c.m.result).toEqual(a.m.result);
      expect(b.state).toBe(a.state);
      expect(c.state).toBe(a.state);
    }
  });
});
