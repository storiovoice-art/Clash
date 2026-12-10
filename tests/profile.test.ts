import { JsonStore, MemoryKV, KEYS } from '../src/logic/ladder/arenaState';
import { normalizeAvatar } from '../src/logic/ladder/identity';
import { defaultProfile, normalizeProfile, validateName } from '../src/logic/ladder/profile';
import { ArenaService } from '../src/logic/ladder/service';
import { Rng } from '../src/logic/rng';

describe('Spielerprofil', () => {
  it('Namensprüfung', () => {
    expect(validateName('')).not.toBeNull();
    expect(validateName('   ')).not.toBeNull();
    expect(validateName('Ab')).not.toBeNull();
    expect(validateName('Abc')).toBeNull();
    expect(validateName('Größter König')).toBeNull();
    expect(validateName('Ritter_77!')).toBeNull();
    expect(validateName('Graf-Ulrich.')).toBeNull();
    expect(validateName('ABCDEFGHIJKLMN')).toBeNull();
    expect(validateName('ABCDEFGHIJKLMNO')).not.toBeNull();
    expect(validateName('<script>')).not.toBeNull();
    expect(validateName('Na😀me')).not.toBeNull();
    expect(validateName('a  b c')).not.toBeNull();
  });

  it('Standard: "Spieler" plus Zahl und zufälliger Avatar', () => {
    const p = defaultProfile(new Rng(5));
    expect(p.name).toMatch(/^Spieler\d+$/);
    expect(validateName(p.name)).toBeNull();
  });

  it('Avatar-Daten lassen sich speichern und laden', () => {
    const kv = new MemoryKV();
    const svc = new ArenaService(new JsonStore(kv), 1);
    expect(svc.profile()).toBeNull();
    const avatar = { head: 7, headwear: 3, accessory: 5, bg: 2, frame: 3 };
    expect(svc.saveProfile({ version: 1, name: ' Rabenkönigin ', avatar })).toBe(true);
    const again = new ArenaService(new JsonStore(kv), 2).profile();
    expect(again).toEqual({ version: 1, name: 'Rabenkönigin', avatar });
    expect(svc.saveProfile({ version: 1, name: 'x', avatar })).toBe(false);
    svc.resetProfile();
    expect(svc.profile()).toBeNull();
    expect(kv.getItem(KEYS.profile)).toBeNull();
  });

  it('kaputte Avatar-Daten werden repariert', () => {
    const fb = { head: 1, headwear: 1, accessory: 1, bg: 1, frame: 1 };
    expect(normalizeAvatar({ head: 99, headwear: -1, accessory: 2, bg: 'x', frame: 0 }, fb)).toEqual({ head: 1, headwear: 1, accessory: 2, bg: 1, frame: 0 });
    expect(normalizeProfile({ name: 'Okay', avatar: null }, new Rng(1))?.name).toBe('Okay');
    expect(normalizeProfile({ name: '' }, new Rng(1))).toBeNull();
  });
});
