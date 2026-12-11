// Ordnet Ereignisse der Spiellogik den Spielklängen zu (rein lesend, ändert nichts am Spiel).
// Regeln: je Karte genau ein Platzieren-Klang (Schwärme: einer für alle), je Angriff genau ein Angriffsklang
// zum Zeitpunkt des Schadens bzw. Abschusses, bei Flächenschaden ein leiser Aufprall. Keine Lauf-, Leerlauf-
// oder Todesklänge. Zauber: ein gemeinsamer Klang für Platzieren und Wirken. Turm-Zerstörung behält ihren Klang.
import type { MatchEvent } from '../match';
import { getAudioConfig, type SfxConfig, type SoundKind } from './audioConfig';
import { familySlots, type SfxSlot } from './sfxRender';

export interface SoundRequest {
  family: string;
  slot: SfxSlot;
  kind: SoundKind;
  /** Position auf dem Feld (für Panning) */
  x: number;
  /** Lautstärke-Faktor (1 = normal) */
  gain: number;
}

export interface SoundLookup {
  /** defId und Position einer (noch vorhandenen) Einheit */
  unit(id: number): { defId: string; x: number } | null;
  /** Kartentyp und Einheit einer Karte */
  card(cardId: string): { type: string; unit?: string } | null;
}

function req(family: string | undefined, slot: SfxSlot, kind: SoundKind, x: number, gain = 1): SoundRequest[] {
  if (!family || !familySlots(family).includes(slot)) return [];
  return [{ family, slot, kind, x, gain }];
}

export function soundsFor(ev: MatchEvent, look: SoundLookup, cfg: SfxConfig = getAudioConfig().sfx): SoundRequest[] {
  switch (ev.type) {
    case 'cardPlayed': {
      const c = look.card(ev.cardId);
      if (!c || c.type === 'spell') return [];
      return req(cfg.cards[ev.cardId] ?? (c.unit ? cfg.units[c.unit] : undefined), 'place', 'place', ev.x);
    }
    case 'spellCast':
      return req(cfg.spells[ev.cardId], 'main', 'spell', ev.x);
    case 'attack': {
      const u = look.unit(ev.id);
      return u ? req(cfg.units[u.defId], 'attack', ev.melee ? 'melee' : 'ranged', u.x) : [];
    }
    case 'impact':
      return req(cfg.units[ev.defId], 'impact', 'impact', ev.x);
    case 'dropLand':
      return req(cfg.cards[ev.cardId], 'impact', 'impact', ev.x);
    case 'crash':
      return req(cfg.crash, 'impact', 'impact', ev.x, 1.3);
    case 'ability':
      return req(cfg.abilities[ev.ability], 'main', 'ability', ev.x);
    case 'towerDestroyed':
      return req(cfg.tower, 'main', 'tower', ev.x);
    default:
      // 'death', 'hit', 'spawn', 'emerge', … : bewusst kein Klang
      return [];
  }
}
