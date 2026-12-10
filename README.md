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

## Figuren

Alle Einheiten erscheinen im Match als animierte 2D-Figuren (selbst gezeichnet, per Code). Jede Figur besteht aus Teilen (Kopf, Körper, Arme, Waffe, Flügel, Räder, Schleimmasse …) und hat die Animationen Erscheinen, Stehen, Laufen, Angriff, Treffer und Tod. Spieler-Figuren sieht man von hinten (laufen nach oben), Gegner von vorne (laufen nach unten). Das Team erkennt man am farbigen Bodenring und an Teamfarben an der Figur (Gürtel, Umhang, Fahne, Sattel …).

* **Zeitverhalten:** Das Lauftempo der Animation folgt der gelaufenen Strecke. Die Angriffsanimation wird aus dem Angriffstakt der Spiellogik berechnet, das Treffer-Bild fällt genau auf den Moment des Schadens (`src/game/figures/timing.ts`, getestet in `tests/figureTiming.test.ts`).
* **Leistung:** Beim Laden werden alle Figuren einmal in Animationsbilder (Texturen) vorgezeichnet. Im Match werden nur noch fertige Bilder angezeigt und wiederverwendet (Objekt-Pools), nichts wird pro Bild neu gezeichnet.
* **Effekte-Qualität:** Niedrig = halb so viele Animationsbilder und keine Partikel; Mittel = normal; Hoch = alle Effekte. Läuft das Spiel auf Niedrig dauerhaft unter 40 FPS, zeigen die Figuren automatisch nur noch eine einfache Pose.
* **Kartensammlung:** Die Karten zeigen ihre Figur. Antippen öffnet eine Vorschau (Spieler- und Gegnerseite) mit Stehen, Laufen, Angriff und Tod.
* **Deck und Handleiste** zeigen weiter die Symbole, weil die Figuren dort zu klein wären.

**Eine Figur bearbeiten:** Jede Figur liegt in einer eigenen Datei in `src/game/figures/` (z. B. `ritter.ts`) und besteht nur aus Daten: Teile aus einfachen Formen, Drehpunkte und Keyframes je Animation. Gemeinsame Farben, Umrandung und Lichtrichtung stehen in `palette.ts`.

**Später eigene Sprite-Sheets (PNG):** Das Match liest nur Texturen mit dem Namen `fig_<einheit>_<team>` (Team 0 = Spieler, 1 = Gegner) und Bildern mit den Namen `idle_0`, `walk_0`, `attack_0`, `death_0` … (Anzahl wie in der Figurendatei). Ein PNG-Atlas mit diesen Namen könnte eine gezeichnete Figur ersetzen, ohne dass sich am Match etwas ändert. Das Laden solcher Dateien ist noch nicht eingebaut.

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
  `figures/` enthält die Figuren-Daten und das Vorzeichnen, `figureLayer.ts` die Darstellung im Match.
  `art.ts` zeichnet Logo, Nachtszene, Menü-Symbole und Schaltflächen per Canvas; `menuUi.ts` enthält die Menü-Bausteine (Schaltflächen, Regler, Schalter, Scrollbereich, Dialog, Übergänge).
* `android/` – Capacitor-Android-Projekt (Paket-ID `de.knochenkrone.arena`, Hochformat, Vollbild).
* `.github/workflows/android.yml` – Tests + APK-Build bei jedem Push.
