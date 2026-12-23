# Mein Songbook

[Übersicht](https://wolffste.github.io/guitar-tabs/) · [Bella Ciao](https://wolffste.github.io/guitar-tabs/play.html?song=bella-ciao)

Statisches Gitarrenbuch mit Tabulatur, Griffbrett, Metronom und Taktwiederholung.
Ein Tipp spielt nur den gewählten Ton oder Griff. Play startet die Wiedergabe.
Die Seite verwendet ES-Module und lädt die Lieddaten per HTTP. Lokal genügt
`python3 -m http.server 8000` im Projektordner. Der bestehende GitHub-Pages-Workflow veröffentlicht Änderungen auf main.

## Ein Lied hinzufügen

1. Das Blatt transkribieren. Nur die Lieddaten und das neu gesetzte PDF veröffentlichen. Das Foto und persönliche Angaben bleiben außerhalb des öffentlichen Repos.
2. Unter `songs/<id>.json` eine Lieddatei anlegen. Als Vorlage dient [Bella Ciao](songs/bella-ciao.json). IDs bestehen aus Kleinbuchstaben, Ziffern und Bindestrichen.
3. Das PDF und optional ein Cover ins Hauptverzeichnis legen und in der Lieddatei verlinken. Ohne Cover erscheint die Gitarre, ohne PDF entfällt der Link.
4. Die ID ohne Dateiendung vorne in [songs/index.json](songs/index.json) eintragen. Die Reihenfolge im Verzeichnis bestimmt die Anzeige. Dateien und Liste gemeinsam committen.

Ein vollständiges Beispiel für einen einzelnen Takt ohne Begleitung

```json
{
  "title": "Übung",
  "key": "C-Dur",
  "bpm": 70,
  "meter": [3, 4],
  "bars": [
    {"notes": [["B1", 2], ["B3", 2], ["e0", 2]]}
  ]
}
```

## Format

- `bpm` zählt Viertel pro Minute (40 bis 160). `meter` enthält Zähler und Nenner (4 oder 8).
- Notenpaare enthalten Saite mit Bund und Dauer in Achteln. `e` ist die hohe E-Saite, `B` die H-Saite, dann folgen G, D, A und das tiefe E. `r` bedeutet Pause. Derzeit werden die leeren Saiten und die Bünde 1 bis 3 unterstützt. Die rhythmische Darstellung ist für einfache Anfängerblätter mit Achtelpausen ausgelegt.
- Jede Summe der Dauern pro Takt entspricht Zähler × 8 / Nenner. `pickup` ist optional und enthält nur die Noten des Auftakts.
- `rounds` gibt die Zahl der Durchläufe ohne Wiederholung des Auftakts an (Standard 1). `omitLast` lässt am Ende des letzten Durchlaufs so viele Achtel aus, etwa die Rückleitung zum ersten Takt. Der vorangehende Schlusston wird eingekreist.
- `chords` teilt einen Takt in gleich lange Abschnitte. Bei nur einem Griff im 4/4-Takt erklingt er auf 1 und 3. Die sechs Zeichen in `shapes` und `fingers` laufen vom tiefen zum hohen E. x bedeutet auslassen, 0 bedeutet leer, ein Bindestrich bedeutet kein Finger. `chordNames` enthält die ausgeschriebenen Akkordnamen.
- `intro`, `tip` und `strumming` sind optionale Hinweise. Die App zeigt sie in der Hilfe, unter den Griffen und bei der Begleitung.
- Der Player verwendet dieselbe MP3 mit Einzelklängen für alle Stücke. Für weitere Tonhöhen wird das nächstgelegene Sample transponiert. Neue Akkorde werden aus den einzelnen Saiten zusammengesetzt.

Die Schriften DM Sans und Fraunces sind mit ihren Lizenztexten in fonts.css enthalten.
