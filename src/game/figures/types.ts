// Datenformat der animierten Einheiten-Figuren.
//
// Jede Figur liegt in einer eigenen Datei (z. B. skelett.ts) und beschreibt nur DATEN:
// Teile (Körper, Kopf, Arme, Waffe, Flügel …) aus einfachen Formen, ihre Drehpunkte und
// Keyframes für jede Animation. Beim Laden zeichnet bake.ts daraus einmalig Animationsbilder
// in eine Textur pro Figur und Team. Im Match werden nur noch fertige Bilder angezeigt.
//
// Vorbereitet für eigene Sprite-Sheets (PNG): Das Match liest ausschließlich Texturen mit
// dem Schlüssel figureTextureKey(id, team) und den Bildnamen figureFrameName(anim, i)
// (siehe bake.ts). Eine PNG-Datei mit denselben Bildnamen und denselben Bildanzahlen
// (FigureDef.anims[…].frames) kann später eine gezeichnete Figur ersetzen, ohne dass sich
// am Match etwas ändert. Das Laden solcher Dateien ist bewusst noch nicht eingebaut.

/** Farbnamen aus der gemeinsamen Palette (palette.ts) oder direkte CSS-Farbe. */
export type ColorName = string;

interface ShapeBase {
  /** Füllfarbe (Palettenname oder CSS-Farbe). */
  c: ColorName;
  /** Ohne Umrandung (z. B. Glanzlichter, Augenleuchten). */
  noLine?: boolean;
  /** Ohne Licht-Verlauf (flache Farbe). */
  flat?: boolean;
  /** Deckkraft 0..1 */
  a?: number;
}

export type Shape =
  | (ShapeBase & { s: 'ell'; x: number; y: number; rx: number; ry: number; rot?: number })
  | (ShapeBase & { s: 'rect'; x: number; y: number; w: number; h: number; r?: number })
  | (ShapeBase & { s: 'poly'; pts: number[] })
  /** Linie (nur Strich), z. B. Bogensehne. w = Strichstärke. */
  | (ShapeBase & { s: 'line'; pts: number[]; w: number });

/** Ein bewegliches Teil der Figur. Koordinaten in Figuren-Einheiten (100 = bisherige Einheitengröße). */
export interface PartDef {
  /** Drehpunkt (z. B. Schulter, Hüfte). */
  pivot: [number, number];
  /** Übergeordnetes Teil: bewegt sich mit (z. B. Unterarm am Oberarm). */
  parent?: string;
  /** Zeichenreihenfolge (klein = hinten). */
  z: number;
  /** Abweichende Reihenfolge in der Rückansicht. */
  zBack?: number;
  /** Nur in einer Ansicht sichtbar: 'front' = Vorderansicht (Gegner), 'back' = Rückansicht (Spieler). */
  view?: 'front' | 'back';
  shapes: Shape[];
}

/** Werte eines Keyframes. Fehlende Werte: 0 bzw. 1 (Skalierung, Deckkraft). */
export interface PoseValues {
  /** Drehung in Grad */
  r?: number;
  x?: number;
  y?: number;
  /** Verschiebung in Blickrichtung (Vorderansicht nach unten, Rückansicht nach oben) */
  f?: number;
  sx?: number;
  sy?: number;
  /** Deckkraft */
  a?: number;
}

/** [Zeitpunkt 0..1, Werte] */
export type Keyframe = [number, PoseValues];

export type AnimName = 'idle' | 'walk' | 'attack' | 'death';

export interface AnimDef {
  /** Anzahl vorgezeichneter Bilder (auf "Niedrig" wird nur jedes zweite gezeigt). */
  frames: number;
  /** Dauer in Sekunden (idle: eine Schleife, death: ganze Animation; walk mit mode 'time': ein Schritt-Zyklus). */
  dur?: number;
  /** Laufen: 'distance' = Bildfolge an zurückgelegte Strecke gekoppelt, 'time' = zeitbasiert (Flieger). */
  mode?: 'distance' | 'time';
  /** Keyframes je Teil. Teile ohne Eintrag bleiben in Grundhaltung. */
  tracks: Record<string, Keyframe[]>;
}

export type DeathFx = 'bones' | 'slime' | 'debris' | 'dust' | 'crash' | 'bombs' | 'pop';

export interface FigureDef {
  /** Einheiten-id aus cards.json */
  id: string;
  /** Breite des Bildausschnitts im Verhältnis zur Einheitengröße (Platz für Waffen, Ausholen, Tod). */
  cell: number;
  /** Schrittlänge in Feldern für einen Lauf-Zyklus (Lauftempo der Animation = Lauftempo der Einheit). */
  stride: number;
  /** Ausholen vor dem Schaden (s) und Nachschwingen danach (s); werden an das Angriffstempo angepasst. */
  windup: number;
  recover: number;
  /** Position des Treffers im Angriffsablauf (0..1). Bei diesem Bild fällt der Schaden. */
  impact: number;
  /** Mündung für Feueratem/Geschoss (Figuren-Einheiten, Vorderansicht; Rückansicht wird gespiegelt). */
  muzzle?: [number, number];
  deathFx: DeathFx;
  parts: Record<string, PartDef>;
  anims: Partial<Record<AnimName, AnimDef>> & { idle: AnimDef; attack: AnimDef; death: AnimDef };
}
