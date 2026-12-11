// Alle Figuren, nach Einheiten-id. Jede Figur liegt in einer eigenen Datei.
// Neue Figur: Datei anlegen (siehe types.ts) und hier eintragen.
import { armbrustschuetzin } from './armbrustschuetzin';
import { babydrache } from './babydrache';
import { drache } from './drache';
import { knochenturm } from './knochenturm';
import { ritter } from './ritter';
import { schleim } from './schleim';
import { schleimgolem } from './schleimgolem';
import { skelett } from './skelett';
import { steinkatapult } from './steinkatapult';
import { armbrustschuetze } from './armbrustschuetze';
import { fledermaus } from './fledermaus';
import { geist } from './geist';
import { graeber } from './graeber';
import { hexe } from './hexe';
import { kanonenturm } from './kanonenturm';
import { kobold } from './kobold';
import { magier } from './magier';
import { rammbock } from './rammbock';
import { riese } from './riese';
import { schwarzskelett } from './schwarzskelett';
import { sigmarider } from './sigmarider';
import { riesenkobold } from './riesenkobold';
import { samurai } from './samurai';
import { heissluftballon } from './heissluftballon';
import { bogenschuetzin } from './bogenschuetzin';
import { speerwerfer } from './speerwerfer';
import { schildwache } from './schildwache';
import { greif } from './greif';
import { luftabwehrturm } from './luftabwehrturm';
import type { FigureDef } from './types';

export const FIGURES: Record<string, FigureDef> = {
  skelett,
  ritter,
  babydrache,
  drache,
  steinkatapult,
  schleimgolem,
  schleim,
  armbrustschuetzin,
  knochenturm,
  armbrustschuetze,
  fledermaus,
  geist,
  graeber,
  hexe,
  kanonenturm,
  kobold,
  magier,
  rammbock,
  riese,
  schwarzskelett,
  sigmarider,
  riesenkobold,
  samurai,
  heissluftballon,
  bogenschuetzin,
  speerwerfer,
  schildwache,
  greif,
  luftabwehrturm,
};

export function figureFor(unitId: string): FigureDef | undefined {
  return FIGURES[unitId];
}
