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
};

export function figureFor(unitId: string): FigureDef | undefined {
  return FIGURES[unitId];
}
