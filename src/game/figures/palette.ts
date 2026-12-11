// Gemeinsamer Stil aller Figuren: eine Farbpalette, eine Umrandung, eine Lichtrichtung.

export const PALETTE: Record<string, string> = {
  outline: '#1c1526',
  shadow: '#000000',
  white: '#fbf7ee',
  black: '#120d18',
  // Knochen
  bone: '#e8dfc4',
  boneDark: '#b9ad8c',
  // Metall
  metal: '#a3adbd',
  metalDark: '#6c7587',
  gold: '#e8b64a',
  // Holz, Leder, Stoff
  wood: '#9a6436',
  woodDark: '#6b4224',
  leather: '#7a5434',
  rope: '#c9a46a',
  cloth: '#4a3d66',
  skin: '#e7b48c',
  hair: '#6b3b22',
  // Stein
  stone: '#8f8a99',
  stoneDark: '#5f5a6a',
  // Drachen
  dragonGreen: '#5bb84e',
  dragonGreenDark: '#357a33',
  dragonRed: '#d0453a',
  dragonRedDark: '#8a2522',
  belly: '#f2cf7c',
  wing: '#a63a4a',
  wingGreen: '#8fd36e',
  horn: '#efe3c0',
  // Schleim
  slime: '#62d470',
  slimeDark: '#2f8f45',
  slimeLight: '#b6f5a8',
  // Leuchten
  eyeRed: '#ff5a3c',
  eyeGlow: '#ffd36a',
  fire: '#ffb03a',
  // Neue Einheiten
  skinDark: '#c48a64',
  witchSkin: '#a8c98a',
  poison: '#7be04a',
  darkBone: '#4a4556',
  darkBoneDeep: '#2e2a38',
  ghost: '#dfe9f2',
  ghostDark: '#a9bccd',
  goblin: '#7fbf4a',
  goblinDark: '#4f8a2c',
  bat: '#4b3a5e',
  batWing: '#6d5288',
  // Stufe 8
  horse: '#8a5a36',
  horseDark: '#5c3a22',
  mane: '#2e2018',
  lacquer: '#2a2430',
  balloon: '#f2e2b8',
  griffin: '#c89a4e',
  griffinDark: '#8a6630',
  feather: '#f4efe2',
  beak: '#f0b43a',
  flak: '#ff9a3a',
};

/** Teamfarben: Spieler blau, Gegner rot (wie Türme und Lebensbalken). */
export const TEAM_COLORS: [{ team: string; teamDark: string; teamLight: string }, { team: string; teamDark: string; teamLight: string }] = [
  { team: '#3f8cf0', teamDark: '#1f4f96', teamLight: '#9cc8ff' },
  { team: '#e2483c', teamDark: '#8e2420', teamLight: '#ffb0a6' },
];

/** Lichtrichtung (von links oben), gilt für alle Figuren. */
export const LIGHT: [number, number] = [-0.6, -0.8];

/** Umrandungsstärke in Figuren-Einheiten (mindestens LINE_MIN_PX Bildpunkte). */
export const LINE_WIDTH = 3.4;
export const LINE_MIN_PX = 1.6;

export function resolveColor(name: string, team: 0 | 1): string {
  const t = TEAM_COLORS[team] as Record<string, string>;
  return t[name] ?? PALETTE[name] ?? name;
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function parseHex(c: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Hellt (amount > 0) oder dunkelt (amount < 0) eine Farbe ab. */
export function shade(c: string, amount: number): string {
  const rgb = parseHex(c);
  if (!rgb) return c;
  const f = (v: number) => (amount >= 0 ? v + (255 - v) * amount : v * (1 + amount));
  return `rgb(${clamp255(f(rgb[0]))},${clamp255(f(rgb[1]))},${clamp255(f(rgb[2]))})`;
}
