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

## Arenenmodus (ab Version 0.5)

* **ELO:** Start bei 0, nie unter 0. Sieg bringt 5–30 Punkte, Niederlage kostet 5–35 Punkte (je nach Stärke des Gegners). Unentschieden ändert nichts.
* **10 Arenen** zu je 500 ELO: Knochenacker, Nebelmoor, Rabenwald, Eisenburg, Drachenschlucht, Verfluchte Katakomben, Glutfeste, Frostzinnen, Himmelsbastion, Thron der Knochenkrone (ab 4500, nach oben offen).
* **Kampf starten:** Gegnersuche im festen Pool aus 50 Bots (Name, Avatar und Wappen bleiben gleich), Intro, dann ein Duell (Bo1) auf der Map der aktuellen Arena. Die Bot-ELO ändert sich spiegelbildlich.
* **Bot-Stärke** wächst mit der ELO: Reaktionszeit, Fehler, Deck-Qualität (vom einfachen Deck bis zu Archetypen wie Schwarm, Tank mit Unterstützung, Fernkampf-Belagerung, Luftangriff, schneller Zyklus, Turmjäger) und Taktik. Bots bekommen nie Extra-Mana und kennen deine Hand nicht.
* **Turniere:** 8 Teilnehmer, Viertelfinale, Halbfinale, Finale (Bo3, Finale Bo3 oder Bo5 je nach Prestige). Prestige Bronze/Silber/Gold/Kristall bestimmt Format, Stärke des Feldes und die Trophäe. Jede Map einer Serie hat ein eigenes Arena-Design; die ELO zählt einmal pro Serie.
* **Profil** mit Avatar-Editor (Kopf, Kopfschmuck, Accessoire, Hintergrund, Rahmen), Arena-Statistik, letzten 20 Matches und **Trophäenraum** mit komplettem Turnierbaum.
* Wird die App mitten in einer Arena- oder Turnier-Map beendet, zählt diese Map beim nächsten Start als Niederlage. Ein laufendes Turnier wird gespeichert und kann fortgesetzt werden.
* Die übrigen Modi vergeben keine ELO; sie bekommen nur das neue Zeit-Embed oben in der Mitte.

## Emotes und Schnellchat (ab Version 0.6)

Rein kosmetisch: Spiellogik, Karten, Bot-Entscheidungen, Regeln, ELO und der Spielstand bleiben unverändert. Es gibt keine freie Texteingabe und keine Netzwerkfunktion.

* **Chat-Button** unten am linken Rand (Sprechblase). Antippen öffnet ein Glas-Panel mit den Reitern „Emotes“ und „Nachrichten“; das Match läuft weiter. Auswahl oder Tippen daneben schließt das Panel. Im Pause-Menü und auf dem Ergebnisbildschirm ist der Button ausgeblendet. Das Lautsprecher-Symbol im Panel schaltet den Gegner für dieses Match stumm.
* **14 Emotes** als animierte Figuren aus dem Spiel: Weinender König, Wütender König, Lachender König, Jubelnder König, Lachender Magier, Schockierter Magier, Wütender Riese, Hexe, Ritter, Skelett, Drache, Kobold, Schleimgolem, Geist.
* **Nachrichten:** Good Game, Well Played, Oh, my bad!, Hahaha, Noob, Loser, Viel Glück!, Danke!, Nicht schlecht!, Revanche?
* **Anzeige:** Sprechblase mit Zeiger, Spieler unten links, Gegner oben rechts (im Arenenmodus oben links am Namensschild). Eine Blase pro Seite, eine neue ersetzt die alte; nach etwa 2,5 Sekunden blendet sie aus.
* **Spam-Schutz:** 1,5 Sekunden Abklingzeit und höchstens 4 Sendungen in 15 Sekunden. Der Button zeigt die Abklingzeit (grau mit Füllung). Beim Senden vibriert das Handy kurz, wenn Vibration an ist.
* **Bot-Reaktionen** (nicht im Übungsmodus und nicht bei den Überlebens-Wellen): bei Matchbeginn, zerstörten Türmen, großem Mana-Vorsprung, verlorener Verteidigung, als Antwort auf dich und am Ende („Good Game“ oder „Well Played“). Jeder Bot hat eine Persönlichkeit (freundlich, frech, still), im Arenenmodus fest pro Bot. Etwa 3 bis 8 Reaktionen pro Match, mit eigenem Zufall ohne Einfluss auf das Spiel.
* **Einstellungen → Emotes und Chat:** Emotes und Nachrichten des Gegners anzeigen, Bot-Reaktionen, Chat-Button im Match anzeigen (alle standardmäßig an).
* **Effekte-Qualität:** Niedrig = ruhige Pose mit leichtem Wippen, Mittel = normale Animation, Hoch = mit Partikeln (Tränen, Dampf, Funken, Flamme …). Alle Emotes werden beim Laden einmal vorgezeichnet.

**Neues Emote oder neue Nachricht:** Alle Werte (Abklingzeit, Blasen, Positionen, Bot-Verhalten, Persönlichkeiten) und die Liste der Emotes und Nachrichten stehen in `src/config/chat.json`. Eine Nachricht braucht nur einen Eintrag dort (Text, Kategorie, Farbe). Ein Emote braucht zusätzlich seine Figur-Daten in `src/game/emotes/` (Grundfigur + Zusatzteile + Keyframes) und einen Eintrag in `src/game/emotes/index.ts`. Das Panel ordnet neue Einträge automatisch an.

## Maps, Map-Veto und Map-Statistik (ab Version 1.0)

* **Maps:** Die 10 Arena-Themen sind die Maps. Sie sind rein optisch, die Regeln sind auf allen Maps gleich.
* **Map-Auswahl:** Duell, Doppel-Mana, Zufalls-Deck, Überlebens-Wellen und Übungsmodus haben auf der Modus-Karte den Knopf „Map: Zufällig“. Ein Tipp öffnet ein Raster aller Maps mit Vorschau und eigener Bilanz. „Zufällig“ wählt vor jedem Match neu, die letzte Auswahl wird gespeichert. Arena-Kämpfe nutzen weiter die Map der aktuellen Arena.
* **Turnier-Map-Pool:** Jedes Turnier zieht beim Erzeugen 7 der 10 Maps; sie stehen in der Turnier-Vorschau.
* **Map-Veto:** Vor jeder Serie des Spielers entscheidet ein Münzwurf, wer beginnt (Seite A). Bo3: A sperrt, B sperrt, A wählt, B wählt, A sperrt, B sperrt, die letzte Map ist der Decider. Bo5: A sperrt, B sperrt, dann vier Wahlen abwechselnd, die letzte Map ist der Decider. Jeder Zug wird mit „Sperren“ bzw. „Wählen“ bestätigt. Zeitlimit 20 s pro Zug (Einstellungen → Arenenmodus → „Zeitlimit im Map-Veto“), danach wählt das Spiel zufällig. Bots ziehen nach 1,5 bis 3 s, nach festen Vorlieben und der sichtbaren Bilanz des Spielers (ab 3 Spielen pro Map); je höher ihre ELO, desto konsequenter. Der Zustand wird nach jedem Zug gespeichert und nach einem Neustart fortgesetzt („Veto fortsetzen“).
* **Bracket und Trophäen:** Ein Tipp auf eine Serie im Bracket oder in den Trophäen-Details zeigt ihre Maps in Spielreihenfolge. Serien zwischen Bots bekommen vereinfacht zufällige Maps aus dem Pool.
* **Statistik pro Map:** gespielt und gewonnen, alle Modi zusammen, im Profil (Reiter „Maps“) und in der Map-Auswahl. Eigener Speicherbereich `knochenkrone.maps.v1`; ältere Spielstände bleiben gültig und starten bei 0.
* **Konfiguration:** `src/config/arena.json` → `mapSelect` und `mapVeto` (Pool-Größe, Zugfolgen, Zeitlimit, Bot-Verzögerung, Bot-Konsequenz). Logik ohne Darstellung in `src/logic/maps/`.

## Klang und Effekte (ab Version 0.9)

* **Musik ohne Rauschen:** Die Musik-Kits werden einmal beim Laden bzw. beim Kit-Wechsel in Audiopuffer gerendert und als nahtlose Schleifen gespielt. Busse Musik und Effekte (Unterbusse Einheiten, Zauber/Türme, Oberfläche) mit 6 dB Reserve und Begrenzer. Messungen und Ursache: `docs/audio.md`.
* **Startsound:** Beim Kaltstart erklingt im Ladebildschirm ein kurzer Startsound des gewählten Kits (2–3 s), der weich in die Menümusik übergeht. Einstellung „Startsound“ (Ton).
* **Spielklänge:** Nur noch beim Platzieren und Angreifen (keine Lauf- oder Todesklänge), eigene Klangfamilien je Einheit, Zauber und Helden-Fähigkeit, abgestimmt auf die Tonart des Musik-Kits. Einstellung „Angriffsgeräusche“: Alle, Reduziert oder Aus.
* **Audio-Diagnose:** Einstellung „Audio-Diagnose anzeigen“ (Ton) zeigt Zustand, Stimmen, Spitzen und Aussetzer.
* **Koboldfass:** fliegt je nach Weite 1,3 bis 1,9 s in höherem Bogen mit Drehung und Zielmarkierung; die Kobolde springen 0,25 s nach dem Platzen heraus.
* **Feuer- und Fass-Effekte:** geschichtete Explosionen (Kern, Feuerball, Funken, Rauch, Druckwelle, Splitter, Lichtschein, Brandfleck) für Koboldfass, Bombenfass, Feuerball, Drachenatem, Ballonbomben und Helden-Brandeffekte. Menge und Schichten folgen der Effekte-Qualität.

## Neue Karten und Emote-Slots (ab Version 0.8)

* **12 neue Karten** (siehe Kartentabelle), alle mit Kartenlevel, Upgrades, eigenen animierten Figuren und Effekten (Pfeilhagel, Ballonbomben, Ballonabsturz). Bot-Decks, Arenen, Turniere, Zufalls-Deck und Überlebens-Wellen nutzen sie.
* **31 Emotes**, davon 17 neue mit den neuen Figuren. Alle sind von Anfang an verfügbar.
* **Hauptmenü → Emotes:** oben 8 Slots, darunter alle Emotes mit Vorschau-Animation. Slot antippen, dann ein Emote: Es wird ausgerüstet; ist es schon in einem anderen Slot, tauschen die beiden. Das Emote-Panel im Match zeigt nur die 8 ausgerüsteten Emotes (Standard: die ersten 8). Gespeichert unter `knochenkrone.emoteslots.v1`. Bot-Reaktionen dürfen alle Emotes verwenden.

## Münzen, Kartenlevel, Helden und Musik (ab Version 0.7)

* **Münzen** (Startguthaben 50) gibt es nur für Siege, einmal pro Match, gespeichert bevor das Ergebnis erscheint. Arena-Kampf: 20 + 5 je Arena (20 bis 65). Turnier: gewonnene Serie = Arena-Sieg × 1,5, Turniersieg zusätzlich 150 / 300 / 600 / 1200 je Prestige. Duell, Doppel-Mana, Zufalls-Deck: 50 % des Arena-1-Werts × Schwierigkeit (Einfach 0,5, Mittel 0,75, Schwer 1) = 5 / 8 / 10. Überlebens-Wellen: 3 je Welle, höchstens 60. Übung, Aufgeben und Abbruch: 0. Münzstand oben im Hauptmenü, in der Kartensammlung und auf dem Deck-Bildschirm.
* **Kartenlevel 1–10:** Upgrade in der Kartensammlung (Karte antippen). Kosten 20, 40, 80, 150, 280, 500, 900, 1600, 2800. Je Level +7 % Leben und Schaden (Zauber: Hauptwert +7 %, Dauer +3 %). Mana, Reichweite, Radius, Tempo, Platzierung und Anzahl bleiben gleich. Level-Abzeichen auf jeder Karte (grau, blau, violett, gold). Filter und Sortierung nach Level. Im Zufalls-Deck haben beide Seiten Level 5.
* **Bot-Level:** Arena/Turnier nach Bot-Arena ±1 (+0/0/1/2 im Turnier je Prestige), Duell Einfach 1–3, Mittel 4–6, Schwer 7–9, Überleben ab Welle 1 Level 1 und +1 alle 3 Wellen, Übung wie der Spieler. Die Gegner-Vorschau zeigt das Ø-Kartenlevel.
* **Helden:** Magier, Ritter, Riese, Hexe, Drache und Schleimgolem lassen sich ab Level 7 für 2500 Münzen einmalig zum Helden aufwerten (Erzmagier, Heldenritter, Titan, Erzhexe, Urdrache, Schleimkönig). Jede platzierte Heldenkarte bringt eine eigene Fähigkeit mit (kein Mana, keine Karte), bereit 3 s nach dem Platzieren: Flammenring, Schildwall, Erdbeben, Totenruf, Feuerraserei, Schleimflut. Runde Knöpfe rechts über der Kartenleiste (bis 4), Ladering, Leuchten wenn bereit. Nicht im Zufalls-Deck. Bots haben ab Arena 6 manchmal Helden.
* **Erweiterte Platzierungszone:** Fällt ein gegnerischer Wachturm, darf man auf dessen Bahnhälfte der Gegnerseite vom Fluss bis zur Turmhöhe platzieren (nicht im Fluss, nicht auf Türmen, nicht am Thron). Gilt für beide Seiten; Zauber, Koboldfass und Gräber unverändert.
* **Musik-Kits** (Einstellungen → Musik-Kit, mit „Anhören“): Burghalle, Taverne, Katakomben, Eisen und Feuer oder Aus. Je Kit Menü-, Kampf- und Endphasen-Musik (letzte Minute, Verlängerung) plus Siegesfanfare und Niederlagen-Jingle. Alles eigene Kompositionen, per WebAudio erzeugt. Die Musik-Lautstärke aus „Ton“ gilt weiter (Standard 0 = stumm).
* **Zurücksetzen:** Einstellungen → Daten → „Münzen und Kartenlevel zurücksetzen“ (nur Münzen, Level und Helden). Neuer, eigener Speicherbereich `knochenkrone.progress.v1`; alte Spielstände bleiben gültig.

## Karten

37 Karten in drei Arten: **Einheiten** (nur auf der eigenen Hälfte), **Zauber** (überall, wirken sofort oder kurz in einem Kreis) und **Gebäude** (eigene Hälfte, Leben verfällt, verschwinden nach ihrer Lebensdauer).

| Karte | Mana | Art | Kurz |
|---|---|---|---|
| Skelett, Skelettarmee, Ritter, Babydrache, Drache, Steinkatapult, Schleimgolem, Armbrustschützin | 1–7 | Einheit | die bisherigen Einheiten |
| Flammentopf | 4 | Zauber | Flächenschaden |
| Knochenturm | 4 | Gebäude | schießt auf alles |
| Magier | 5 | Einheit | Feuerbälle mit Flächenschaden, Boden und Luft |
| Hexe | 4 | Einheit | Giftkugeln: Gift über Zeit, leicht verlangsamt |
| Riese | 5 | Einheit | sehr viel Leben, langsam, anfällig gegen Schwärme |
| Schwarzskelett | 3 | Einheit | wirft Bombenfässer, nur Bodenziele |
| Geist | 3 | Einheit | unsichtbar bis zum ersten Turmangriff |
| Gräber | 4 | Einheit | überall setzbar, ca. 1 s unter der Erde |
| Koboldfass | 3 | Einheit | Fass fliegt überallhin, 4 Kobolde |
| Fledermausschwarm | 2 | Einheit | 5 schnelle, schwache Flieger |
| Armbrustschütze | 2 | Einheit | günstiger Fernkämpfer, Boden und Luft |
| Rammbock | 4 | Einheit | greift nur Türme/Gebäude an, wird nach 3 s schneller |
| Kanonenturm | 3 | Gebäude | schießt 30 s auf Bodenziele |
| Wuttrank | 2 | Zauber | 6 s rote Zone: eigene Einheiten schneller und stärker |
| Blitztrank | 3 | Zauber | Flächenschaden, vernichtet Schwärme, schwach gegen Türme |
| Eistrank | 4 | Zauber | friert Gegner, Gebäude und Türme 4 s ein |
| Klonzauber | 3 | Zauber | kopiert eigene Einheiten (Kopien: 20 % Leben, voller Schaden) |
| Pfeilhagel | 3 | Zauber | Pfeilregen im Kreis, Boden und Luft, vernichtet Schwärme, schwach gegen Türme |
| Sigma Rider | 4 | Einheit | sehr schneller Reiter mit Hammer, greift nur Türme an |
| Kobolde / Koboldarmee | 2 / 4 | Einheit | 2 bzw. 7 schnelle, schwache Kobolde |
| Riesenkobold | 5 | Einheit | großer Tank, viel Leben, Nahkampf |
| Samurai | 4 | Einheit | schneller Nahkämpfer, hoher Einzelschaden, anfällig gegen Schwärme |
| Heißluftballon | 5 | Einheit | langsamer Flieger, nur Türme und Gebäude, Bomben; stürzt beim Tod mit Flächenschaden ab |
| Bogenschützinnen | 3 | Einheit | 2 Fernkämpferinnen, Boden und Luft |
| Speerwerfer | 2 | Einheit | billiger Fernkämpfer, Boden und Luft |
| Schildwache | 3 | Einheit | robuster, billiger Nahkämpfer |
| Greif | 4 | Einheit | schneller fliegender Nahkämpfer, Boden und Luft |
| Luftabwehrturm | 4 | Gebäude | schießt 30 s nur auf Luftziele |

**Platzierung:** Normale Einheiten und Gebäude nur auf der eigenen Hälfte. Koboldfass, Gräber und alle Zauber dürfen aufs ganze Feld, auch direkt neben gegnerische Türme (Koboldfass und Gräber nicht auf Türme und nicht in den Fluss). Die Vorschau zeigt die erlaubte Fläche, bei Zaubern den Wirkungskreis.
**Zustände:** Eingefroren (bläulich mit Eiskristallen), Unsichtbar (eigener Geist halb durchsichtig, gegnerischer nur als Schimmern), Gift (grün), Wut (roter Schimmer), Klon (türkis), Untertauchen (Erdhügel mit Erdspur, Staubwolke beim Auftauchen). Klone und Kobolde zählen zur Obergrenze gleichzeitiger Einheiten.

## Menüs und Einstellungen

* **Ladescreen** mit echtem Ladefortschritt und wechselnden Spieltipps. Die Tipps stehen in `src/config/tips.json` – einfach weitere Zeilen in die Liste `tips` schreiben.
* **Hauptmenü** mit animierter Nachtszene (Burg, Mond, Nebel, Fledermäuse, Glühwürmchen). Die Animationen laufen nur im Menü und stoppen im Match.
* Menüpunkte: Spielen, Arenenmodus, Profil, Deck, Kartensammlung, Statistiken, Einstellungen, Info.
* **Einstellungen:** Musik- und Effekt-Lautstärke, Vibration, Standard-Schwierigkeit, Kartensteuerung (Ziehen/Tippen/beides), Lebensbalken (immer/bei Schaden), Schadenszahlen, Bildschirm bleibt im Match an, Effekte-Qualität (Niedrig/Mittel/Hoch), FPS-Anzeige, Emotes und Chat (Gegner anzeigen, Bot-Reaktionen, Chat-Button), Statistiken bzw. Fortschritt zurücksetzen, im Arenenmodus außerdem Arena-Fortschritt zurücksetzen, Trophäen löschen und Profil zurücksetzen (jeweils mit Bestätigung). Alles wird lokal gespeichert; die Standardwerte entsprechen dem Verhalten von Version 0.1.

## Figuren

Alle Einheiten erscheinen im Match als animierte 2D-Figuren (selbst gezeichnet, per Code). Jede Figur besteht aus Teilen (Kopf, Körper, Arme, Waffe, Flügel, Räder, Schleimmasse …) und hat die Animationen Erscheinen, Stehen, Laufen, Angriff, Treffer und Tod. Spieler-Figuren sieht man von hinten (laufen nach oben), Gegner von vorne (laufen nach unten). Das Team erkennt man am farbigen Bodenring und an Teamfarben an der Figur (Gürtel, Umhang, Fahne, Sattel …).

* **Zeitverhalten:** Das Lauftempo der Animation folgt der gelaufenen Strecke. Die Angriffsanimation wird aus dem Angriffstakt der Spiellogik berechnet, das Treffer-Bild fällt genau auf den Moment des Schadens (`src/game/figures/timing.ts`, getestet in `tests/figureTiming.test.ts`).
* **Leistung:** Beim Laden werden alle Figuren einmal in Animationsbilder (Texturen) vorgezeichnet. Im Match werden nur noch fertige Bilder angezeigt und wiederverwendet (Objekt-Pools), nichts wird pro Bild neu gezeichnet.
* **Effekte-Qualität:** Niedrig = halb so viele Animationsbilder und keine Partikel; Mittel = normal; Hoch = alle Effekte. Läuft das Spiel auf Niedrig dauerhaft unter 40 FPS, zeigen die Figuren automatisch nur noch eine einfache Pose.
* **Kartensammlung:** Die Karten zeigen ihre Figur. Antippen öffnet eine Vorschau (Spieler- und Gegnerseite) mit Stehen, Laufen, Angriff und Tod.
* **Deck und Handleiste** zeigen weiter die Symbole, weil die Figuren dort zu klein wären. Zauber tragen oben rechts ein Flaschen-, Gebäude ein Turm-Abzeichen.
* **Kartensammlung und Deck-Bildschirm** lassen sich nach Art filtern (Alle, Einheiten, Zauber, Gebäude) und nach Manakosten sortieren.

**Eine Figur bearbeiten:** Jede Figur liegt in einer eigenen Datei in `src/game/figures/` (z. B. `ritter.ts`) und besteht nur aus Daten: Teile aus einfachen Formen, Drehpunkte und Keyframes je Animation. Gemeinsame Farben, Umrandung und Lichtrichtung stehen in `palette.ts`.

**Später eigene Sprite-Sheets (PNG):** Das Match liest nur Texturen mit dem Namen `fig_<einheit>_<team>` (Team 0 = Spieler, 1 = Gegner) und Bildern mit den Namen `idle_0`, `walk_0`, `attack_0`, `death_0` … (Anzahl wie in der Figurendatei). Ein PNG-Atlas mit diesen Namen könnte eine gezeichnete Figur ersetzen, ohne dass sich am Match etwas ändert. Das Laden solcher Dateien ist noch nicht eingebaut.

## Balancing – alles in den Konfigurationsdateien

* `src/config/cards.json` – alle Karten und Einheiten (Kosten, Leben, Schaden, Angriffstempo, Reichweite, Lauftempo, Zieltyp, Flug, Flächenschaden, Todes-Spawn …).
  Neue Werte: `placement` (`own`/`anywhere`), `drop` (Flugzeit des Fasses), `burrowTime` (Gräber), `invisibleUntilTowerAttack` (Geist), `poison` (Hexe: Schaden/s, Dauer, Verlangsamung), `charge` (Rammbock: nach wie vielen Sekunden, wie viel schneller), bei Zaubern `effect` (`damage`, `rage`, `freeze`, `clone`), `duration`, `speedMultiplier`, `attackRateMultiplier`, `damageMultiplier`, `cloneHpFactor` und `towerDamageFactor`.
  **Neue Karte:** Eintrag in `units` (bei Truppen/Gebäuden) und in `cards` hinzufügen – fertig. Unbekannte Symbole bekommen ein Ersatzsymbol.
* `src/config/balance.json` – Arena, Türme, Mana-Rate, Matchdauer, Verlängerung, Einheitenlimit, Standard-Deck, Bot-Decks, Bot-Verhalten pro Stufe, Modi und Überlebens-Wellen.
  Neu: `randomDeckMinTroops`/`randomDeckMaxSpells` (Zufalls-Deck: mindestens 4 Einheiten, höchstens 2 Zauber), `survival.lateUnitPool` und `survival.lateFromWave` (neue Einheiten ab Welle 4).

* `src/config/chat.json` – Emotes und Schnellchat (siehe oben).
* `src/config/arena.json` – Arenenmodus: ELO-Formel (`elo`), Arena-Größe und Namen/Farben (`arenaSize`, `arenas`), Bot-Pool (`botPool`), Matchmaking-Spanne (`matchmaking.spread`), Bot-Stärke je Arena (`botStrength.anchors`, `tacticThresholds`), Deck-Archetypen (`archetypes`), Turniere (`tournament`: Orte, Prestige-Stufen mit Farbe, ELO-Bonus und Finalformat, Wahrscheinlichkeiten), Avatar-Teile, Wappen, Namenssilben und die 10 Map-Farben (`maps.themes`).

* `src/config/progression.json` – Münzen (`coins`), Kartenlevel und Upgrade-Kosten (`levels`, auch `costFactor` je Karte), Bot-Kartenlevel (`botLevels`), Helden und Fähigkeiten (`heroes`).
* `src/config/audio.json` – Pegel, Busse, Begrenzer, Musik-Rendering, Startsound, Diagnose sowie Spielklänge und Mixer (`sfx`: Stimmengrenzen, Abstand, Prioritäten, Pegel, Zuordnung der Klangfamilien).
* `src/config/effects.json` – Feuer- und Fass-Effekte: Partikelgrenzen und Schichten je Effekte-Qualität, Brandfleck-Dauer, Fassbogen.
* Koboldfass in `cards.json`: `drop` (Basis-Flugzeit) und `dropFlight` (`min`, `max`, `nearDist`, `farDist`, `spawnDelay`).
* `src/config/music.json` – Musik-Kits als Musterdaten (Tonart, Tempo, Akkorde, Melodien, Schlagzeug, Überblendzeit). `files` ist für spätere OGG-Dateien vorbereitet.
* In `balance.json` steht unter `placementZone` die erweiterte Platzierungszone (Tiefe, Thron-Abstand, Gebäude erlaubt, Bot-Nutzung).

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
  `chat/` enthält Emotes und Schnellchat ohne Darstellung (Konfiguration, Spam-Schutz, Blasen, Bot-Reaktionen, Einstellungen, Panel-Aufteilung).
  `ladder/` enthält den Arenenmodus ohne Darstellung (ELO, Arenen, Bot-Pool, Bot-Stärke, Serien, Turniere, Trophäen, Profil, Speicher).
* `src/game/` – Darstellung mit Phaser 3 (Szenen, Symbole, Sound per WebAudio, Speichern in `localStorage`).
  `figures/` enthält die Figuren-Daten und das Vorzeichnen, `emotes/` die Emote-Figuren, `chatUi.ts` und `chatBubbles.ts` Panel und Sprechblasen, `figureLayer.ts` die Darstellung im Match.
  `art.ts` zeichnet Logo, Nachtszene, Menü-Symbole und Schaltflächen per Canvas; `menuUi.ts` enthält die Menü-Bausteine (Schaltflächen, Regler, Schalter, Scrollbereich, Dialog, Übergänge).
* `android/` – Capacitor-Android-Projekt (Paket-ID `de.knochenkrone.arena`, Hochformat, Vollbild).
* `.github/workflows/android.yml` – Tests + APK-Build bei jedem Push.
