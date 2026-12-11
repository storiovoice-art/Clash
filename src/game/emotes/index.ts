// Alle Emote-Figuren, nach id (muss zu den Einträgen in src/config/chat.json passen).
// Neues Emote: Daten anlegen (siehe types.ts), hier eintragen und in chat.json ergänzen.
import { dracheFlamme, geistBuh, hexeKichert, koboldTanzt, magierLacht, magierSchockiert, rieseWuetend, ritterSalut, schleimgolemErschrickt, skelettLacht } from './figuren';
import { koenigJubelt, koenigLacht, koenigWeint, koenigWuetend } from './koenig';
import { sigmariderAufbaeumen, sigmariderGrinst, samuraiVerbeugt, samuraiKlinge, ballonSchwebt, ballonBombe, koboldLacht, koboldWeint, riesenkoboldTrommelt, riesenkoboldGaehnt, greifKreischt, bogenschuetzinZwinkert, bogenschuetzinTrifft, schildwacheBlockt, schildwacheNickt, speerwerferJubelt, luftabwehrSalut } from './neue';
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
    sigmariderAufbaeumen,
    sigmariderGrinst,
    samuraiVerbeugt,
    samuraiKlinge,
    ballonSchwebt,
    ballonBombe,
    koboldLacht,
    koboldWeint,
    riesenkoboldTrommelt,
    riesenkoboldGaehnt,
    greifKreischt,
    bogenschuetzinZwinkert,
    bogenschuetzinTrifft,
    schildwacheBlockt,
    schildwacheNickt,
    speerwerferJubelt,
    luftabwehrSalut,
  ].map((e) => [e.id, e]),
);
