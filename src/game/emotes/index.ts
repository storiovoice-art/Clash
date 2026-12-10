// Alle Emote-Figuren, nach id (muss zu den Einträgen in src/config/chat.json passen).
// Neues Emote: Daten anlegen (siehe types.ts), hier eintragen und in chat.json ergänzen.
import { dracheFlamme, geistBuh, hexeKichert, koboldTanzt, magierLacht, magierSchockiert, rieseWuetend, ritterSalut, schleimgolemErschrickt, skelettLacht } from './figuren';
import { koenigJubelt, koenigLacht, koenigWeint, koenigWuetend } from './koenig';
import type { EmoteDef } from './types';

export const EMOTES: Record<string, EmoteDef> = Object.fromEntries(
  [
    koenigWeint,
    koenigWuetend,
    koenigLacht,
    koenigJubelt,
    magierLacht,
    magierSchockiert,
    rieseWuetend,
    hexeKichert,
    ritterSalut,
    skelettLacht,
    dracheFlamme,
    koboldTanzt,
    schleimgolemErschrickt,
    geistBuh,
  ].map((e) => [e.id, e]),
);
