# Audio: Messung, Ursache des Rauschens und neue Struktur

## 1. Messung der bisherigen Musik (vor der Überarbeitung)

Gemessen mit einem echten `OfflineAudioContext` in Chromium (dieselbe WebAudio-Klangerzeugung wie im Spiel,
Musik-Lautstärke 100 %, je Abschnitt zwei Schleifendurchläufe):

| Kit/Abschnitt | Spitze | übersteuert | Sprünge > 0,2 | NaN |
|---|---|---|---|---|
| Burghalle Menü / Kampf / Endphase | −17,4 / −10,6 / −10,0 dBFS | 0 | 0 | 0 |
| Taverne Menü / Kampf / Endphase | −17,5 / −16,7 / −10,8 dBFS | 0 | 0 / 0 / **4** | 0 |
| Katakomben Menü / Kampf / Endphase | −13,9 / −13,0 / −11,6 dBFS | 0 | 0 | 0 |
| Eisen und Feuer Menü / Kampf / Endphase | −15,5 / −12,7 / −11,1 dBFS | 0 | 0 / 0 / **8** | 0 |

Weitere Messungen im selben Aufbau:

* **Rechenlast:** Burghalle/Endphase braucht im Audio-Thread **159 ms Rechenzeit je Sekunde Musik** mit Hall
  (71 ms ohne Hall) – auf einem schnellen Desktop-Rechner. Ein Mittelklasse-Handy ist etwa 4- bis 8-mal
  langsamer: Der Audio-Thread schafft seine Puffer dann nicht mehr rechtzeitig → **Aussetzer, hörbar als
  Knistern/Rauschen**. Hauptlast: der Faltungshall (2,2 s Stereo-Impulsantwort) und je Note neu erzeugte
  Oszillator-, Filter- und Gain-Knoten (rund 19 Noten/s, jede mit bis zu 3 Knoten).
* **Planung im Haupt-Thread:** Die Töne wurden alle 100 ms per `setInterval` mit 0,35 s Vorlauf geplant.
  Hängt das Spiel (Szenenwechsel, Laden, Garbage Collection) länger als der Vorlauf, starten Töne verspätet
  mitten in ihrer Hüllkurve → **Klicks**, oder sie fallen weg.
* **Harte Einsätze:** Trommeln und Rauschen (Snare, Becken) starteten mit voller Lautstärke ohne Einblendung
  → die 4 bzw. 8 Klick-Sprünge oben. Die Soundeffekte (`tone()`) taten dasselbe: der Treffer-Klang springt
  in einem Sample auf seine volle Lautstärke.
* **Kein Master-Begrenzer:** Effekte gleichzeitig (Turm fällt + 2 Zauber + Treffer) erreichen 0,53; mit der
  Musikspitze zusammen bis **−1,4 dBFS** ohne jede Begrenzung – bei lauteren Einstellungen oder mehr
  Ereignissen übersteuert die Summe.
* Unkritisch: Schleifennähte (der Takt lief nahtlos weiter), NaN-Werte (keine), Rauschpuffer der Musik
  (einmal erzeugt). Die Effekte erzeugten ihren Rauschpuffer allerdings bei jedem Klang neu.

**Ursache:** Das Knistern kommt hauptsächlich von Aussetzern des Audio-Threads (zu viel Echtzeit-Synthese mit
Faltungshall auf dem Handy) und von verspätet geplanten bzw. hart einsetzenden Noten. Übersteuerung der
Musik selbst war es nicht.

## 2. Lösung

* **Musik offline vorrendern.** Ein eigener kleiner Synthesizer in reinem TypeScript (`src/logic/audio/dsp.ts`:
  Oszillatoren ohne Aliasing, Hüllkurven mit mindestens 5 ms Ein- und 20 ms Ausblendung, Biquad-Filter,
  Schroeder-Hall) rendert jedes Stück des gewählten Kits einmal in Puffer (`musicRender.ts`). Im Spiel
  laufen nur noch `AudioBufferSourceNode`s – praktisch keine Last im Audio-Thread, keine Planung im
  Haupt-Thread.
* **Warum kein `OfflineAudioContext`?** Derselbe Renderer läuft in den Tests (Node, ohne WebAudio) und im
  Spiel; die Tests messen also genau den Klang, den das Spiel abspielt. Er ist deterministisch (eigener
  Zufall) und lässt sich in kleinen Portionen rendern, sodass der Ladebildschirm flüssig bleibt. Ein
  `OfflineAudioContext` rendert dagegen in einem Stück, ist in Tests nicht verfügbar und hätte im Spiel
  dieselben Klickquellen wie vorher.
* **Nahtlose Schleifen:** Noten am Ende klingen über den Anfang aus (Schreibposition modulo Schleifenlänge),
  der Hall läuft zweimal über die Schleife. Test: Die Naht ist identisch mit durchgehend gespielter Musik.
* **Speicher:** 32 kHz Stereo, je Kit 15–24 MB (Grenze 40 MB). Nur das gewählte Kit liegt im Speicher.
* **Reihenfolge beim Laden:** Startsound, dann Menü (im Ladebalken), Kampf, Endphase, Fanfare und Jingle im
  Hintergrund. Kit-Wechsel in den Einstellungen rendert im Hintergrund mit Fortschrittsanzeige.
* **Busse:** Musik und Effekte → Master (Gain 0,5 = 6 dB Reserve) → Begrenzer. Effekte in Unterbusse
  Einheiten, Zauber/Türme und Oberfläche, je mit leichtem Kompressor. Alle Pegeländerungen geglättet.
* **Diagnose:** Einstellungen → Ton → „Audio-Diagnose anzeigen“: Zustand des Audio-Kontexts, aktive Stimmen,
  Spitzen vor dem Begrenzer, Aussetzer der Audio-Uhr, Speicher der Musik, Zustand des Startsounds.

## 3. Messung nach der Überarbeitung

Alle Stücke aller Kits (Tests `tests/audioMusic.test.ts`): 0 übersteuerte Samples, 0 Klick-Sprünge,
0 NaN, Spitzen zwischen −6 und −20 dBFS, Schleifennaht gleich der durchgehenden Wiedergabe.

## 4. Startsound und Autoplay

* Jedes Kit hat einen eigenen Startsound (2–3 s, `intro` in `src/config/music.json`): Burghalle Pauke,
  Blechfanfare und Streicherakkord; Taverne Lautenakkord mit Flötenmotiv; Katakomben tiefe Glocke mit
  Orgelakkord; Eisen und Feuer Trommelschläge mit Fanfare.
* Ablauf: Im Ladebildschirm wird zuerst nur der Startsound gerendert und sofort gespielt; danach rendert der
  Ladebalken die Menümusik. Der Ladebildschirm bleibt mindestens so lange wie der Startsound (höchstens 3 s).
  Sobald das Menü erscheint, blendet der Startsound in 0,8 s in die Menümusik über.
* Nur beim Kaltstart (`StartSoundGate`), nicht bei Rückkehr aus dem Hintergrund oder Menüwechseln, nicht bei
  Kit „Aus“, Musik-Lautstärke 0 oder ausgeschalteter Einstellung „Startsound“.
* **Autoplay auf Android:** Capacitor stellt die WebView bereits mit
  `setMediaPlaybackRequiresUserGesture(false)` ein (`Bridge.java`); `MainActivity` setzt es zusätzlich
  ausdrücklich. Damit darf der Audio-Kontext ohne Berührung starten. In Chromium mit erzwungener
  Gesten-Regel (`--autoplay-policy=user-gesture-required`) lief der Kontext im Test ebenfalls. Bleibt er auf
  einem Gerät trotzdem gesperrt, wartet das Spiel höchstens 0,4 s; danach entfällt der Startsound still
  (Diagnose: „Startsound: blockiert“), und die Menümusik beginnt bei der ersten Berührung.
* Hinweis: Die Musik-Lautstärke steht in neuen Spielständen weiterhin auf 0 (Verhalten seit Version 0.1).
  Der Startsound folgt der Musik-Lautstärke und ist dann nicht zu hören.

## 5. Spielklänge und Mixer

* **Nur Platzieren und Angreifen:** Je Karte ein Platzieren-Klang (Schwärme ein gemeinsamer), je Einheit ein
  Angriffsklang. Keine Lauf-, Atem-, Leerlauf- oder Todesklänge, keine Schleifen. Turm-Zerstörung behält
  ihren Klang. Zauber: ein Klang für Platzieren und Wirken. Helden-Fähigkeiten: je ein eigener Klang.
* **Auslöser:** ausschließlich Ereignisse der Spiellogik (`src/logic/audio/soundEvents.ts`): `cardPlayed`,
  `spellCast`, `attack` (Nahkampf im Moment des Treffers, Fernkampf im Moment des Abschusses), `impact`
  (neues, rein beschreibendes Ereignis beim Aufprall eines Geschosses mit Flächenschaden), `dropLand`,
  `crash`, `ability`, `towerDestroyed`. Die Arena-Türme schießen ohne Klang (sie sind keine Karten).
* **Klangfamilien:** 27 Einheiten-Familien, 6 Zauber, 6 Helden-Fähigkeiten, Turm; je 3 Varianten
  (`src/logic/audio/sfxRender.ts`). Zuordnung zu Einheiten, Karten, Zaubern und Fähigkeiten in
  `src/config/audio.json` (`sfx`). Alle Klänge werden im Ladebildschirm einmal in Mono-Puffer gerendert
  (222 Puffer, ca. 8,6 MB, unter Node ca. 0,3 s), höchstens 0,4 s lang (Zauber und Fähigkeiten 0,9 s).
* **Mixer** (`src/logic/audio/mixer.ts`): höchstens 10 Stimmen (Reduziert 5), je Familie höchstens 2 und
  mindestens 90 ms Abstand, weitere Treffer werden zu einer etwas lauteren Gruppen-Stimme zusammengefasst
  (1 + 0,35·ln n, höchstens 1,6). Priorität Turm/Zauber > Fähigkeit > Fernkampf/Aufprall > Nahkampf >
  Platzieren; bei voller Grenze wird die niedrigste Priorität verdrängt (20-ms-Ausblendung) oder der neue
  Klang verworfen. Die Summe der Spitzen bleibt unter dem Budget 1,2: mit Musik bei voller Lautstärke
  ergibt das am Master höchstens −1,4 dBFS (Stresstest mit 40 gleichzeitigen Ereignissen).
* **Kompressoren:** WebAudio-Kompressoren verstärken automatisch nach (Unterbusse +5,8 dB, Begrenzer
  +0,9 dB). Das wird direkt dahinter exakt ausgeglichen (Kennlinie ohne Knie). In Chromium gemessen: unter
  der Schwelle Faktor 1,000, darüber nur leiser – der Kompressor macht nie lauter.
* **Stimmung:** tonale Klänge (Feuerball, Gift, Geist, Zauber, magische Fähigkeiten) werden auf einen Ton der
  Tonleiter des gewählten Kits gelegt (±2 Stufen um A4, Abweichung ±0,6 %). Perkussive Klänge bleiben neutral
  (±3 %). Panning nach Feldposition (±0,4). Turm, Zauber und Fähigkeiten senken die Musik 150 ms um 2,5 dB.
* **Einstellung „Angriffsgeräusche“:** Alle, Reduziert (5 Stimmen, kein Zusatz-Aufprall) oder Aus (keine
  Angriffs- und Aufprallklänge). Effekte-Qualität „Niedrig“ wirkt wie Reduziert.
* **Wiedergabe** (`src/game/audio/sfxPlayer.ts`): Puffer-Quelle → Lautstärke → Stereo-Position → Unterbus.
  Ketten aus einem Pool, alle Knoten werden nach dem Ende getrennt.

## 6. Koboldfass und Feuer-Effekte

* **Flugzeit:** `dropFlightTime` (`src/logic/dropFlight.ts`) linear zwischen 1,3 s (Wurfweite ≤ 6 Felder) und
  1,9 s (≥ 26 Felder), 1,6 s bei mittlerer Weite; Kobolde erscheinen 0,25 s nach dem Platzen
  (`dropSpawn`-Ereignis) und springen in 0,2 s heraus. Werte in `cards.json` (`dropFlight`). Die Anzeige
  rechnet den Flug aus der Spielzeit der Simulation (`kegFlightProgress`) statt mit einem eigenen Tween:
  Bild und Landung fallen in denselben Simulationsschritt. Der Bot nutzt dieselbe Spiellogik.
* **Effekte:** `src/logic/fx/fireParticles.ts` (reine Rechnung, eigener Zufallsgenerator, vorbelegter Pool),
  Anzeige `src/game/fireFxLayer.ts` (weicher Sprite-Atlas einmal vorgezeichnet, ein Bild je Pool-Platz).
  Grenzen: insgesamt 60 / 260 / 520 Partikel, je Effekt 10 / 40 / 80 (Niedrig / Mittel / Hoch).
* **Messung (Chromium, Software-Grafik):** 6 gleichzeitige Explosionen, wiederholt: Rechenzeit der
  Effekt-Anzeige im Schnitt 0,31 ms pro Bild, höchstens 2,1 ms; Partikelzahl gedeckelt bei 520; nach
  100 Explosionen keine weiteren Bildobjekte. Die Bildrate der Software-Grafik im Test (4–5 FPS) ist
  unabhängig von den Effekten und nicht aussagekräftig für Geräte mit GPU.
