# Knochenkrone: Arena

Ein 2D-Echtzeit-Kartenspiel für Android im Hochformat. Zwei Bahnen, Türme, Mana, Karten ausspielen – die Einheiten kämpfen automatisch.
Alles läuft **offline gegen Bots**: keine Konten, keine Server, keine Werbung, keine Käufe. Alle Namen, Figuren und Grafiken sind eigene Erfindungen und werden per Code gezeichnet.

## APK herunterladen

* **Releases:** Bei jedem Push auf `main` baut GitHub Actions eine APK und legt sie unter *Releases* ab (`Knochenkrone-Arena.apk`, neueste oben).
* **Artifacts:** Zusätzlich hängt bei jedem Lauf unter *Actions → „Android-APK bauen“ → Lauf auswählen → Artifacts* die Datei `Knochenkrone-Arena-APK` (ZIP mit der APK).

Installation: APK auf dem Handy öffnen, „Installation aus unbekannten Quellen“ für Browser/Dateimanager erlauben, installieren.
Da alle Builds mit demselben Debug-Schlüssel signiert sind, lassen sich neue Versionen einfach über alte installieren.

## Spielmodi

| Modus | Beschreibung |
|---|---|
| Duell | 3 Minuten gegen den Bot, danach 1 Minute Verlängerung (erster zerstörter Turm gewinnt) |
| Doppel-Mana | wie Duell, Mana lädt doppelt so schnell |
| Zufalls-Deck | beide Seiten bekommen 8 zufällige Karten |
| Überlebens-Wellen | immer stärkere Wellen, bis der Thronturm fällt – Highscore = überstandene Wellen |
| Übungsmodus | kein Zeitlimit, kein Bot, schnelles Mana |

Bot-Schwierigkeit: Einfach, Mittel, Schwer (Schwer bekommt kein Extra-Mana und kennt deine Hand nicht).

## Menüs und Einstellungen

* **Ladescreen** mit echtem Ladefortschritt und wechselnden Spieltipps. Die Tipps stehen in `src/config/tips.json` – einfach weitere Zeilen in die Liste `tips` schreiben.
* **Hauptmenü** mit animierter Nachtszene (Burg, Mond, Nebel, Fledermäuse, Glühwürmchen). Die Animationen laufen nur im Menü und stoppen im Match.
* Menüpunkte: Spielen, Deck, Kartensammlung, Statistiken, Einstellungen, Info.
* **Einstellungen:** Musik- und Effekt-Lautstärke, Vibration, Standard-Schwierigkeit, Kartensteuerung (Ziehen/Tippen/beides), Lebensbalken (immer/bei Schaden), Schadenszahlen, Bildschirm bleibt im Match an, Effekte-Qualität (Niedrig/Mittel/Hoch), FPS-Anzeige, Statistiken bzw. Fortschritt zurücksetzen. Alles wird lokal gespeichert; die Standardwerte entsprechen dem Verhalten von Version 0.1.

## Balancing – alles in zwei Dateien

* `src/config/cards.json` – alle Karten und Einheiten (Kosten, Leben, Schaden, Angriffstempo, Reichweite, Lauftempo, Zieltyp, Flug, Flächenschaden, Todes-Spawn …).
  **Neue Karte:** Eintrag in `units` (bei Truppen/Gebäuden) und in `cards` hinzufügen – fertig. Unbekannte Symbole bekommen ein Ersatzsymbol.
* `src/config/balance.json` – Arena, Türme, Mana-Rate, Matchdauer, Verlängerung, Einheitenlimit, Standard-Deck, Bot-Decks, Bot-Verhalten pro Stufe, Modi und Überlebens-Wellen.

Nach einer Änderung prüfen die Tests (`npm test`) automatisch, ob die Konfiguration gültig ist.

## Entwicklung

```bash
npm install
npm run dev        # im Browser spielen (http://localhost:5173)
npm test           # Logik-Tests (Mana, Kampf, Zielwahl, Sieg-Regeln, Bot, Simulation)
npm run build      # Web-Build nach dist/
npx cap sync android && cd android && ./gradlew assembleDebug   # APK lokal (Android SDK nötig)
node scripts/make-icons.cjs   # App-Icon/Splash aus scripts/icon.svg neu erzeugen
```

## Aufbau

* `src/logic/` – reine Spiellogik ohne Grafik (Match, Kampf, Zielwahl, Mana, Deck, Bot, Wellen). Vollständig mit Vitest getestet.
* `src/game/` – Darstellung mit Phaser 3 (Szenen, Symbole, Sound per WebAudio, Speichern in `localStorage`).
  `art.ts` zeichnet Logo, Nachtszene, Menü-Symbole und Schaltflächen per Canvas; `menuUi.ts` enthält die Menü-Bausteine (Schaltflächen, Regler, Schalter, Scrollbereich, Dialog, Übergänge).
* `android/` – Capacitor-Android-Projekt (Paket-ID `de.knochenkrone.arena`, Hochformat, Vollbild).
* `.github/workflows/android.yml` – Tests + APK-Build bei jedem Push.
