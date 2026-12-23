<div align="center">

<img src="build/icon.png" alt="Mizan" width="120">

# Mizan

**Eine Seite des Quran pro Tag** – würdevoll, ruhig, ohne Ablenkung.<br>
Arabisch, Deutsch (Bubenheim & Elyas) und ein kurzer Tafsir.

[![Herunterladen](https://img.shields.io/github/v/release/qmaxxil/mizan?label=Herunterladen&style=for-the-badge&color=1F7A5A&labelColor=1c1c1e)](https://github.com/qmaxxil/mizan/releases/latest)

![macOS](https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-3a3a3c?style=flat-square&logo=apple&logoColor=white)
![Windows](https://img.shields.io/badge/Windows-10%2F11-3a3a3c?style=flat-square)
![Linux](https://img.shields.io/badge/Linux-AppImage-3a3a3c?style=flat-square&logo=linux&logoColor=white)
![Kostenlos](https://img.shields.io/badge/kostenlos-ohne%20Werbung-30D158?style=flat-square)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-3a3a3c?style=flat-square)](LICENSE)

<img src="docs/titel.png" alt="Mizan zeigt eine Seite des Quran in Uthmani-Schrift mit Surenname" width="700">

</div>

Ich bin Student und sitze fast täglich am Rechner. 
Gleichzeitig möchte ich den Koran aber nicht vernachlässigen. 
Vor einiger Zeit habe ich gemerkt: Wenn ich vor jeder Lerneinheit kurz eine Seite samt Übersetzung lese, kostet mich das kaum Zeit – aber die wichtigste Tat des Tages ist schon mal erledigt. Genau aus diesem Gedanken ist diese kleine App entstanden. Ich hoffe dass sie euch so sehr hilft wie auch mir. 

## In 3 Schritten loslegen

1. **[Neueste Version herunterladen](https://github.com/qmaxxil/mizan/releases/latest)** für dein System (siehe [Herunterladen](#herunterladen)).
2. Installieren und einmal öffnen. Warnt das System beim ersten Mal, hilft der passende [Hinweis](#hinweise-zum-ersten-öffnen).
3. Fertig. Ab jetzt öffnet sich Mizan jeden Tag von selbst mit der nächsten Seite.

## Was die App zeigt

<div align="center"><img src="docs/ablauf.png" alt="Die drei Stufen: arabische Seite, deutsche Übersetzung, Tafsir mit Zitat" width="900"></div>

Die App öffnet sich beim ersten Aufwachen oder Anmelden des Tages (ein neuer Tag beginnt um 4 Uhr) und zeigt:

1. **Die arabische Seite** des Madani-Mushaf (604 Seiten) in der Uthmani-Hafs-Schrift.
   Darunter die Knöpfe „Gelesen“ und „Nicht gelesen“.
2. **Die deutsche Übersetzung** von Bubenheim & Elyas, Vers für Vers.
3. **Einen kurzen Tafsir** zu einem Vers der Seite – vor allem nach Ṭabāṭabāʾīs *al-Mīzān*, immer mit Quelle –, dazu ein Wort von **Imam ʿAlī** aus *Nahj al-Balāgha* und den Hinweis auf die Seite von morgen.

Weitere Regeln:

- Wird das Fenster vor dem Ende geschlossen, kommt eine Erinnerung; ein Klick darauf öffnet die Seite wieder (bis 4 Uhr morgens).
- „Nicht gelesen“ beendet den Tag – morgen kommt dieselbe Seite noch einmal.
- „Seite wählen“ (oben links, nur vor „Gelesen“) springt zu einer beliebigen Seite.
- Nach Seite 604 beginnt der Quran wieder bei Seite 1.
- Wer sich eine Mindest-Lesezeit wünscht, setzt in `src/main.js` den Wert `UNLOCK_SECONDS` (z. B. `180` für 3 Minuten).
- Strg/Cmd **+** / **−** / **0** vergrößert, verkleinert oder setzt die Schrift zurück.
- Die App läuft unauffällig im Hintergrund (Symbol in der Menü- bzw. Taskleiste). Dort lässt sich der Autostart ausschalten und die App beenden.

## Herunterladen

Fertige Dateien gibt es unter **[Releases](../../releases)**:

| System | Datei |
| --- | --- |
| macOS (Apple Silicon, M1–M4) | `Mizan-…-mac-arm64.dmg` |
| macOS (Intel) | `Mizan-…-mac-x64.dmg` |
| Windows 10/11 | `Mizan-…-win-x64.exe` |
| Linux | `Mizan-…-linux-x86_64.AppImage` |

Beim **ersten Start** braucht die App Internet: Sie lädt die Quran-Schrift sowie Text und Übersetzung der Seiten von [quran.com](https://quran.com) und speichert sie. Danach reicht es, ab und zu online zu sein (sie lädt jeweils zwei Wochen im Voraus).

### Hinweise zum ersten Öffnen

Die App ist nicht bei Apple oder Microsoft kostenpflichtig signiert. Deshalb warnt das System einmalig:

- **macOS:** DMG öffnen, die App in „Programme“ ziehen. Meldet macOS, die App sei „beschädigt“ oder „nicht verifiziert“, einmal im Terminal ausführen:
  ```bash
  xattr -cr /Applications/Mizan.app
  ```
  Danach normal öffnen.
- **Windows:** Bei „Der Computer wurde durch Windows geschützt“ auf **Weitere Informationen → Trotzdem ausführen** klicken.
- **Linux:** Datei ausführbar machen und starten:
  ```bash
  chmod +x Mizan-*.AppImage && ./Mizan-*.AppImage
  ```
  Die App trägt sich selbst in den Autostart ein (`~/.config/autostart`). Auf Linux gibt es kein Signal für das Entsperren des Bildschirms; die App reagiert dort auf das Aufwachen aus dem Ruhezustand und prüft zusätzlich jede Minute, ob ein neuer Tag begonnen hat.

## Häufige Fragen

**Brauche ich Internet?**<br>
Nur beim ersten Start und danach ab und zu: Die App lädt die Seiten jeweils zwei Wochen im Voraus.

**Ich habe eine Seite verpasst.**<br>
Kein Problem: Mit „Nicht gelesen“ kommt dieselbe Seite morgen noch einmal. Über „Seite wählen“ springst du zu jeder beliebigen Seite.

**Wie schalte ich den Autostart aus?**<br>
Über das Symbol in der Menü- bzw. Taskleiste.

**Kostet das etwas?**<br>
Nein. Keine Werbung, kein Konto, kein Abo.

## Selbst bauen

Voraussetzung: [Node.js](https://nodejs.org) 20 oder neuer.

```bash
npm install
npm start          # App starten
npm run test-start # Testmodus: eigener Datenordner, ohne Autostart
npm run dist       # Installationsdatei für das eigene System bauen (Ordner dist/)
```

Ein neues Release entsteht automatisch über GitHub Actions, sobald ein Versions-Tag hochgeladen wird:

```bash
git tag v1.0.0 && git push --tags
```

## Inhalt und Quellen

- **Quran-Text** (Uthmani Hafs, QPC) und **Übersetzung** von Frank Bubenheim und Nadeem Elyas werden zur Laufzeit über die öffentliche [quran.com-API](https://api-docs.quran.foundation) geladen und **nicht** mit diesem Projekt verteilt. Die Rechte an der Übersetzung liegen bei ihren Herausgebern.
- Die **Quran-Schrift** „KFGQPC Uthmanic Script Hafs“ (King Fahd Glorious Quran Printing Complex) wird ebenfalls zur Laufzeit von der Quran Foundation geladen.
- Die **Tafsir-Texte** (`data/tafsir.json`) sind eigene, kurze Zusammenfassungen nach bestem Wissen, vor allem nach Ṭabāṭabāʾīs *al-Mīzān*; die Quellen sind jeweils angegeben. Sie ersetzen kein Studium der Originale – Hinweise auf Fehler sind willkommen.
- Die **Zitate von Imam ʿAlī** (`data/zitate.json`) sind eigene deutsche Wiedergaben aus *Nahj al-Balāgha* mit Angabe der Nummer.
- Die deutschen **Surennamen** (`data/chapters.json`) sind eigene Übertragungen.

## Lizenz

Der Programmcode und die eigenen Texte in `data/` stehen unter der [MIT-Lizenz](LICENSE).
