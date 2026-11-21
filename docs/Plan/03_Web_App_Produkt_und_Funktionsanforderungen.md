# Produkt- und Funktionsanforderungen
## Tierheim-Betriebssystem mit dezentralem Pflegestellennetzwerk und behördenfähiger Fallverwaltung

**Dokumenttyp:** Produktanforderungsdokument (PRD) + fachliches Lastenheft + Einführungskonzept  
**Version:** 1.0 – Konzeptentwurf zur Abstimmung  
**Stand:** 19. November 2026  
**Geltungsraum:** Deutschland; Pilot vorzugsweise mit einem bestehenden Tierheim, landes- und kommunalspezifische Ausprägungen separat  
**Tiergruppen:** alle Tierheimtiere im allgemeinen Betriebsmodus; zusätzliche Fachmodule für **Reptilien, Amphibien und Wirbellose**  
**Bevorzugtes Startmodell:** Unabhängiger Plattformbetreiber + kooperierendes Tierheim als operativer Pilotpartner + vertraglich angebundene private Pflegestellen  
**Adressaten:** Projektinitiator, Tierheimleitung, Tierpfleger, ehrenamtliche Helfer, Tierärzte, IT-Entwicklung, Datenschutz-/IT-Sicherheitsverantwortliche, künftig zuständige Behörden

> **Einordnung:** Dieses Dokument beschreibt fachlich notwendige bzw. vorgeschlagene Softwarefunktionen. „MUSS“ ist eine Produktanforderung, **nicht automatisch eine gesetzliche Pflicht**. Rechtsabhängige Funktionen bedürfen je Tierart, Vorgang, Bundesland, behördlicher Zuständigkeit und Genehmigung einer gesonderten Prüfung. Der Einsatz als offizielles Behördenfachverfahren ist **nicht** Gegenstand der ersten Pilotstufe.

---

# Teil A – Produktstrategie und Leitprinzipien

## 1. Ausgangslage und Ziel

Das Projekt soll zuerst den **gesamten operativen Alltag eines Tierheims** in einer leicht verständlichen Web-App abbilden. Mitarbeitende sollen nicht zwischen Aktenordnern, Tabellen, Messenger-Gruppen, E-Mails und Speziallisten wechseln müssen. Tiere, Personen, Gehege, Aufgaben, Behandlungen, Verträge, Kosten und Termine sollen in einem zusammenhängenden Arbeitsablauf verwaltet werden.

Die Plattform soll zugleich einen **dokumentierten Unterbringungsverbund** ermöglichen: Ein Tierheim kann geeignete private Pflegestellen prüfen, freigeben, beauftragen und begleiten. Später sollen dafür zuständige Veterinär-, Naturschutz- und weitere Behörden nur auf die jeweils rechtlich zulässigen Verfahren und Informationen zugreifen können. Dies ist **keine öffentliche Vermittlungsbörse für beschlagnahmte Tiere**.

### 1.1 Ergebnisversprechen an die Tierheimleitung

1. **Jeden Morgen wissen:** Welche Tiere sind wo? Was ist heute dringend? Welche Unterlagen und Freigaben fehlen?
2. **Jedes Tier nachvollziehen:** Herkunft, Zuständigkeit, Halter-/Verwahr- und Eigentumsstatus, Gesundheit, Behandlung, Gehege, Aufgaben, Kosten und Verbleib.
3. **Arbeit steuern:** Wer macht was bis wann? Was wurde erledigt? Wo fehlen Kapazitäten?
4. **Unterbringung planen:** Freie geeignete Plätze im Tierheim und bei vertraglich angebundenen Stationen finden, ohne unzulässige Verlegungen zu ermöglichen.
5. **Weniger doppelte Dateneingabe:** Einmal erfasste Daten fließen in Übergabeprotokolle, Tierakten, Pflegepläne, Kostenberichte und öffentliche Tierprofile – jeweils nur soweit zulässig.
6. **Rechenschaft ablegen:** Für berechtigte Prüfer und Auftraggeber mit wenigen Schritten einen verständlichen, vollständigen Nachweis zusammenstellen.

### 1.2 Erfolgsbedingung

Die App wird **zuerst Arbeitsmittel**, dann Dokumentenarchiv und erst in späteren Ausbaustufen behördenübergreifendes Fachverfahren. Behördenakzeptanz entsteht vor allem durch korrekte Zuständigkeiten, Datenqualität, Sicherheit, nachvollziehbare Abläufe, überprüfbare Unterlagen und einfache Übergaben – nicht durch möglichst viele Buttons.

## 2. Entscheidungsgrundlagen

| Entscheidung | Vorgabe |
|---|---|
| Erster Kunde/Nutzer | Ein reales Pilot-Tierheim mit Verantwortlichen und täglicher Nutzung |
| Weiterer Kernnutzer | Private Pflegestellen, zunächst über das Pilot-Tierheim angebunden |
| Behörden | Anfangs strukturierte Auskunft und exportierbare Vorgangsdossiers; später gezielte Zugänge nach Vereinbarung |
| Tiergruppen | Universelle Tierheimverwaltung; Exoten-spezifische Zusatzfelder und regelbasierte Fachworkflows |
| Behördenentscheidungen | Immer durch berechtigte menschliche Stelle; Software bereitet vor, prüft Vollständigkeit, sperrt risikoreiche Aktionen |
| Rechtsdaten | Versioniert und mit Geltungsbereich; keine pauschalen automatischen Aussagen zur Zulässigkeit |
| Architektur | Mehrmandantenfähig und organisationsübergreifend, Datenbereiche strikt getrennt |
| Oberfläche | Rollenbezogen, mobil nutzbar, einfache Sprache, stufenweise Anzeige von Details |
| Einführung | Parallelbetrieb, Datenübernahme, Schulung, messbare Pilot-Kriterien |

## 3. Priorisierung und Release-Stufen

**P0 / Pilot-MUSS:** Ohne diese Funktion ist der tägliche Tierheimbetrieb bzw. sichere Pilotbetrieb nicht möglich.  
**P1 / Nach Pilot:** Verlässlich nutzbare Erweiterung für Vermittlung, Ehrenamt, Verwaltung, Rechnungen und mehrere Partner.  
**P2 / Behördenkooperation:** Fallbezogene Behördenportale, erweiterte Dokumentenaustausche und verfahrensspezifische Integrationen, **erst nach organisatorischer und rechtlicher Freigabe**.  
**P3 / Spezialfälle:** Komplexe Sicherstellungen, invasive Arten, Gefahrtiere, umfassende amtliche Verfahrensführung, erweiterte Automatisierungen.

Diese Stufen beschreiben **Produktreihenfolge**, nicht die Wichtigkeit rechtlicher Pflichten: Ein tatsächlich notwendiger Nachweis muss bereits im Pilotfall korrekt geführt werden, selbst wenn das entsprechende Spezialmodul erst später kommt. Solche Fälle sind bis dahin manuell oder über ein eingeschränktes Ausnahmeverfahren zu bearbeiten bzw. vom Pilotbetrieb auszunehmen.

## 4. Nutzerrollen und Hauptaufgaben

| Rolle | Was sie täglich in der App erledigt |
|---|---|
| Tierheimleitung | Belegung, Risiken, Rückstände, Finanzierung, Freigaben, Berichte, Teamkoordination |
| Aufnahme-/Büroteam | Anfragen, Aufnahme, Finder/Abgeber, Verträge, Kontakte, Termine, Abrechnungen |
| Tierpflege | Tagesplan, Versorgung, Beobachtung, Fütterung, Gehege, Quarantäne, Medikamentengabe gemäß Anweisung |
| Tierheim-Tierarzt / externer Tierarzt | Untersuchungen, Befunde, tierärztliche Anweisungen, Therapie-/Kontrollpläne innerhalb erlaubter Zugriffe |
| Ehrenamtliche | Nur zugewiesene Aufgaben, Schichten, allgemeine Tierinformationen nach Freigabe |
| Private Pflegestelle | Eigene Tiere, Pflege- und Notfallinfos, Aufgaben, Bestandsmeldung, Kostenbelege, Zwischenfälle |
| Netzwerkkoordination | Stationsprüfung, Kapazitäten, Matching, Fahrten, Nachkontrollen, Verträge |
| Datenschutz/Compliance | Zugriffsverzeichnisse, Lösch-/Aufbewahrungsregeln, Prüfprotokolle, Anfragen |
| Behörde, später | Zugeordnete Fälle, beauftragte Unterbringung, Nachweise, schriftlich zugewiesene Freigabeverfahren |
| Plattformbetreiber | Softwarebetrieb und Mandantenverwaltung – **kein routinemäßiger Einblick in sämtliche Tier- und Behördenakten** |

### 4.1 Das alltagsnahe Grundprinzip

Eine Tierpflegerin braucht „**Heute bei mir**“, nicht „Verfahrensrecht, Unterlagen & mehr“. Ein Aufnahme-Mitarbeiter braucht „**Tier aufnehmen**“, nicht eine Liste mit 70 Pflichtformularen. Ein Behördenmitarbeiter braucht „**Meine Vorgänge**“, nicht das gesamte Tierheim.

---

# Teil B – Oberfläche, Arbeitsabläufe und Funktionskatalog

## 5. Informationsarchitektur und Bedienung

### 5.1 Maximal sechs Hauptbereiche für den Tierheimbetrieb

| Hauptnavigation | Inhalt |
|---|---|
| **Heute** | Persönliche Aufgaben, Warnungen, Tagesereignisse, offene Aufnahmen, Kurz-KPIs |
| **Tiere & Fälle** | Tierliste, Gruppen/Kolonien, Aufnahme, Akten, Herkunft, Rechtsstatus, Vermittlung |
| **Pflege & Medizin** | Pflegepläne, Medikamente, Behandlungen, Quarantäne, Kontrollen, Beobachtungen |
| **Plätze & Stationen** | Räume, Gehege, Belegung, Kapazitäten, Pflegestellen, Verlegungen |
| **Kontakte & Organisation** | Personen, Abgeber, Finder, Interessenten, Team, Ehrenamt, Schichten, Nachrichten |
| **Verwaltung & Berichte** | Dokumente, Kosten, Rechnungen, Bestände, Auswertungen, Einstellungen, Rechtshinweise |

*Die Navigation ist rollenabhängig.* Ein Tierpfleger sieht nicht alle Verwaltungsfunktionen. Für spätere Behördenzugänge gibt es eine **eigene, reduzierte Portaloberfläche**, keine Kopie der Tierheimverwaltung.

### 5.2 Verbindliche UX-Regeln

- **Eine Suchleiste** für Tiere, Namen, Aktenzeichen, Tier-IDs, Standorte und Kontakte; Ergebnisse nach Berechtigung gefiltert.
- **Eine primäre Aktion pro Bildschirm** („Aufnehmen“, „Eintragen“, „Übergeben“, „Abschließen“).
- **Einfache Standardansicht**, erweiterte Details über „Mehr anzeigen“; keine erzwungene Vollständigkeit irrelevanter Felder.
- **Vordefinierte Vorlagen**, automatische Vorbelegung, zuletzt verwendete Werte, wiederkehrende Aufgaben.
- **Mobil sofort bedienbar**: Fotos aufnehmen, Barcode/QR-Code scannen, Fütterung und Kontrolle abhaken, Beobachtung erfassen.
- **Klare Zustände**: Entwurf / offen / in Prüfung / freigegeben / gesperrt / abgeschlossen; Warnungen müssen den nächsten Schritt nennen.
- **Fehlervermeidung**: Entwürfe speichern, vor kritischen Aktionen bestätigen, erklärende Fehlermeldungen, Rückfragen statt stillschweigender Änderungen.
- **Nicht jeder Hinweis ist ein Alarm**: Tagesarbeit von medizinischen Notfällen und Rechts-/Sicherheitsblockaden unterscheiden.
- **Barrierefreiheit**: Tastaturbedienung, Screenreader-Beschriftung, gut lesbare Schrift, ausreichender Kontrast, kein alleiniger Farbcode; technische Prüfung nach für die jeweiligen Nutzer einschlägigen Anforderungen der EN 301 549/BITV.
- **Nutzerführung**: Kontextbezogene Kurzhilfe, Beispielwerte, Favoriten, Rollenstartseiten; keine Pflicht zu langem Schulungshandbuch.

### 5.3 Beispiel: Leitungs-Dashboard

```text
Guten Morgen – Tierheim Musterstadt                   [Tier aufnehmen]

57 Tiere im Haus   8 in Pflegestellen   3 geplante Aufnahmen

HEUTE WICHTIG
  ! 2 tierärztliche Kontrollen überfällig
  ! 1 behördlich verwahrtes Tier: Verlegung nicht freigegeben
  ! 3 Stationsfreigaben laufen bald ab

MEIN TEAM                      KAPAZITÄT
  16 von 22 Aufgaben erledigt   Quarantäne: 1/3 Plätze frei
  2 Schichten offen             Geckos: 4/6 geeignete Plätze

[Aufnahmen] [Aufgaben] [Plätze prüfen] [Tagesbericht]
```

*Darstellung ist eine fachliche Skizze, kein fertiger Bildschirm.*

## 6. Funktionsanforderungen – Kernbetrieb des Tierheims

Die folgenden Tabellen definieren Anforderungen mit **eindeutiger ID**, Priorität und prüfbarem Ergebnis. Details zu Datenfeldern und Sonderfällen folgen in den Kapiteln 7–15.

### 6.1 Aufnahme, Tier- und Fallakten

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| AUF-01 | P0 | Aufnahmeassistent: Fund, freiwillige Abgabe, Verlegung, behördlicher Auftrag, sonstige Herkunft | Ein Nutzer kann einen Vorgang mit Mindestdaten anlegen und später vervollständigen |
| AUF-02 | P0 | Tierakte mit eindeutiger Tier-ID, Art, Foto, Kennzeichnung und Zustand | Eine Tierakte ist jederzeit auffindbar, Änderungen werden historisiert |
| AUF-03 | P0 | Gruppen-/Kolonieakte, Bestand in Stückzahl/Einheiten, Zu- und Abgänge | Auch 40 Wirbellose einer Kolonie können als Gruppe mit Teilabgängen erfasst werden |
| AUF-04 | P0 | Tier und Fall getrennt, n:m-Verknüpfungen | Ein Fall enthält mehrere Tiere; ein Tier kann mehrere getrennte Verfahren haben |
| AUF-05 | P0 | Eigentum, Gewahrsam, Halter, Verwahrer und Verfügungsberechtigung getrennt erfassen | Verlegung ändert nicht automatisch Eigentum oder Verfügungsbefugnis |
| AUF-06 | P0 | Unbekannte Tierart/Alter/Geschlecht als „ungeklärt“ statt erfundener Pflichtwerte | Aufnahme ohne gesicherte Artbestimmung möglich; offene Prüfung wird angelegt |
| AUF-07 | P0 | Mehrere Tiere in einem Erfassungsvorgang mit Einzel- oder Gruppenakten | Massenaufnahme kopiert gemeinsame Falldaten ohne doppelte Eingabe |
| AUF-08 | P0 | Anhänge: Fotos, Herkunftspapiere, Befunde, Verfügungen, unterschriebene Übergaben | Dateien sind versioniert, auffindbar und berechtigungsabhängig sichtbar |
| AUF-09 | P0 | Ereignis-/Lebenslaufchronik: Aufnahme, Untersuchung, Behandlung, Transport, Übergabe, Tod | Für ein Tier kann eine chronologische Historie exportiert werden |
| AUF-10 | P1 | Duplikatprüfung für Personen, Tiere, Chips, Aktenzeichen | Nutzer wird vor möglichen Dubletten gewarnt und kann sie prüfen |
| AUF-11 | P1 | Öffentliche Tierprofile für vermittlungsfähige Tiere | Keine personenbezogenen oder gesperrten Verfahrensdaten erscheinen online |
| AUF-12 | P1 | Individuelle Art- und Haltungssteckbriefe als interne Wissensbasis | Tierakten können validierte, versionierte Pflegevorlagen übernehmen |

### 6.2 Tagespflege, Medizin und Tierwohl

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| PFL-01 | P0 | Pflege- und Fütterungsplan je Tier, Gruppe und Gehege | Aufgaben entstehen nach Intervallen; Durchführung mit Person und Zeit erfasst |
| PFL-02 | P0 | Beobachtung: Gewicht, Appetit, Verhalten, Häutung, Ausscheidungen, Zustand | Werte, Einheiten, Datum und Kommentar dokumentiert |
| PFL-03 | P0 | Haltungsparameter pro Art/Gehege: Temperatur, Feuchte, UV, Wasserwerte soweit relevant | Sollbereich ist vom Messwert getrennt; Abweichungen sind sichtbar |
| PFL-04 | P0 | Quarantäne- und Isolationsstatus inkl. Zutritts-/Transferhinweisen | Ohne Freigabe ist eine normale Verlegung nicht einfach abschließbar |
| PFL-05 | P0 | Tierärztliche Termine, Befunde, Behandlungspläne und Nachkontrollen | Anstehende Nachkontrollen erscheinen automatisch bei Verantwortlichen |
| PFL-06 | P0 | Medikamentengabe nach hinterlegter gültiger Anweisung | Person, Zeit, Präparat, Dosis, Einheit und Abweichung protokolliert |
| PFL-07 | P0 | Sofortmeldung kritischer Vorfälle: Entweichen, schwere Erkrankung, Tod | Eskalationskontakt und Notfallprozess sind direkt verfügbar |
| PFL-08 | P1 | Wiederkehrende Gesundheits- und Haltungsreports | Tierarzt erhält nur die freigegebenen medizinischen Informationen |
| PFL-09 | P1 | Vorrats- und Ablaufkontrolle bestimmter Medikamente/Verbrauchsmittel | Ablaufwarnungen und Bestandsbewegungen nachvollziehbar; keine eigenständige Apothekersoftware |
| PFL-10 | P1 | Dokumentierte tierärztliche Freigabe zur Aufhebung bestimmter Isolationen | Prüfer und Rechtsgrund/-auftrag bleiben nachvollziehbar |

**Wichtig:** Die App darf keine Diagnose, Arzneimittelverordnung, Dosierung oder Euthanasieentscheidung eigenständig vorgeben. Fachliche Vorlagen dürfen eine tierärztliche Entscheidung nur unterstützen.

### 6.3 Räume, Gehege, Kapazitäten, Sicherheit und Ressourcen

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| PLA-01 | P0 | Standort → Gebäude → Raum → Gehege/Behälter abbilden | Jedes Tier hat einen aktuellen, historisierten tatsächlichen Aufenthaltsort |
| PLA-02 | P0 | Kapazitäten artspezifisch und technisch, nicht nur „x Plätze“ | Auswahl zeigt nur grundsätzlich geeignete freie Plätze; Prüfung bleibt erforderlich |
| PLA-03 | P0 | Reservierungen und geplante Ein-/Auszüge | Das System verhindert einfache Doppelbelegung ohne dokumentierte Ausnahme |
| PLA-04 | P0 | Quarantäne-/Sicherheitszonen mit Regeln | Unzulässige Verlegungen zeigen Sperrgrund und erforderliche Freigabe |
| PLA-05 | P0 | Belegungsübersicht nach Tiergruppe und Station | Leitung sieht Engpässe sofort, inkl. privater Stationen mit gültigem Status |
| PLA-06 | P1 | Gehegeprüfung, Reinigung, Technikwartung, Ausbruchsicherung | Wiederkehrende Kontrollen werden abgezeichnet und protokolliert |
| PLA-07 | P1 | Lagerverwaltung für Futter, Verbrauchsmittel, Terrarientechnik | Mindestbestand und Verbrauch je Kostenstelle möglich |
| PLA-08 | P1 | Standort-/Rettungs- und Notfallpläne mit Berechtigungen | Kritische Kontaktdaten für zuständige Personen schnell verfügbar |

### 6.4 Aufgaben, Personal, Ehrenamt und Zusammenarbeit

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| ORG-01 | P0 | Aufgaben mit Verantwortlichem, Fälligkeit, Status und Tier-/Fallbezug | Jede offene Aufgabe hat nachvollziehbaren Bearbeitungsstand |
| ORG-02 | P0 | Rollenbasierte Tageslisten: „Heute für mich / mein Team“ | Tierpfleger sieht nur Aufgaben und Daten seiner Zuständigkeit |
| ORG-03 | P0 | Wiederkehrende Aufgaben und Vorlagen | Eine Haltungsroutine erzeugt kein manuelles tägliches Neu-Anlegen |
| ORG-04 | P0 | Interne Notiz und fallbezogene @-Zuweisung ohne Messenger-Chaos | Klärungen bleiben beim Vorgang dokumentiert |
| ORG-05 | P1 | Schichtplan, Vertretungen, Bereitschaften, Urlaub/Abwesenheit | Offene kritische Aufgaben werden einer Vertretung zugeordnet |
| ORG-06 | P1 | Ehrenamtlichen-Onboarding, Qualifikationen, Einweisung, Einsatzlimits | Nicht eingewiesene Helfer können gefährliche Tätigkeiten nicht zugeteilt bekommen |
| ORG-07 | P1 | Aufgaben- und Kommunikationsvorlagen, Erinnerungsregeln | Benachrichtigungen sind abonnierbar und sinnvoll priorisiert |
| ORG-08 | P1 | Tätigkeits- und Zeitnachweis auf Wunsch | Leistungen für Berichte und Kosten können aggregiert werden |

### 6.5 Kontakte, Abgaben, Fundanfragen und Vermittlung

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| KON-01 | P0 | Gemeinsames Kontaktregister mit differenzierten Rollen | Eine Person kann Finder, Vorbesitzer oder Interessent sein, ohne doppelte Akte |
| KON-02 | P0 | Anfrageposteingang mit Status, zuständigem Team und Folgetermin | Keine Anfrage wird ohne Zuständigkeit im Mailpostfach vergessen |
| KON-03 | P0 | Ausfüllbare Aufnahme-, Abgabe- und Übergabeprotokolle | Stammdaten werden automatisch übernommen; Unterzeichnungsform passend zum Vorgang |
| KON-04 | P1 | Vermittlungsworkflow: Bewerbung, Gespräch, Eignung, Besuch, Vertrag, Nachkontrolle | Nur Tiere mit rechtswirksamer Freigabe können abgeschlossen vermittelt werden |
| KON-05 | P1 | Fundtierworkflow inkl. Fundbehörde und Eigentümerermittlung | Fundtier ist bis zur rechtlich geklärten Weitergabe nicht frei vermittelbar |
| KON-06 | P1 | Website-Synchronisation für öffentliche Vermittlungstiere | Veröffentlichungsfelder sind getrennt von internen oder sensiblen Daten |
| KON-07 | P1 | E-Mail-Vorlagen, Gesprächsnotizen, Termine und Erinnerungen | Jede Kommunikation kann bei entsprechender Berechtigung dem Fall zugeordnet werden |
| KON-08 | P1 | Nachbetreuungs- und Rückgabeprozess | Rückläufer bekommt nachvollziehbaren neuen Aufnahmevorgang |

### 6.6 Finanzverwaltung, Spenden und Beschaffung

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| FIN-01 | P0 | Kostenträger, Auftraggeber, Rechnungsempfänger und Zahlungspflicht getrennt | Ein Verwahrfall weist klar aus, an wen tatsächlich abgerechnet wird |
| FIN-02 | P0 | Kosten pro Tier/Fall/Station: Futter, Versorgung, Tierarzt, Transport, Sonderkosten | Leitung kann einen vollständigen Kostenbericht als CSV/PDF exportieren |
| FIN-03 | P0 | Belege mit Freigabe und Budgetgrenzen | Nicht genehmigte Ausgaben bleiben erkennbar; Notfälle gesondert dokumentiert |
| FIN-04 | P1 | Rechnungsentwürfe, Leistungsnachweise, Gebühren/Tagessätze | Beauftragte Leistungen sind nachvollziehbar abrechenbar |
| FIN-05 | P1 | Spenden, Fördermittel und zweckgebundene Zuordnung | Zweckbindung und Verwendung können getrennt dokumentiert werden |
| FIN-06 | P1 | Exporte für Buchhaltung; optional DATEV-kompatible Schnittstellen | Exportformat wird mit Pilot-Tierheim und Steuerberatung abgestimmt |
| FIN-07 | P1/P2 | Elektronische Rechnungen, etwa XRechnung, wo vom Rechnungsempfänger verlangt | Gültiges Format und behördenspezifischer Übermittlungsweg vor Einsatz geprüft |
| FIN-08 | P1 | Budget-/Kostenübersichten, offene Forderungen und einfache Liquiditätsberichte | Zahlen sind prüfbar und keine Ersatz-Finanzbuchhaltung |
| FIN-09 | P2 | Spendenbescheinigungen und Zahlungsintegration | Erst nach steuerlicher Prüfung des konkreten Trägers und seiner Berechtigung |

**Abgrenzung:** Die erste Version ist ein **operatives Kosten- und Leistungsmanagement**, kein vollständiges doppisches Buchführungs-, Lohn- oder Steuerprogramm.

---

## 7. Exoten-spezifische Anforderungen

Die Tierverwaltung muss sowohl eine einzelne Boa als auch eine Gruppe Pfeilgiftfrösche, eine Spinnenzuchtgruppe oder eine Kolonie Schaben korrekt erfassen. Der normale Tierheimbetrieb bleibt dabei für alle anderen Tiergruppen verwendbar.

| ID | Prio | Anforderung | Nachweis im Test |
|---|---|---|---|
| EXO-01 | P0 | Wissenschaftlicher Artname, Synonyme, deutsche Bezeichnung und Unsicherheitsgrad | „Artbestimmung ausstehend“ erzeugt keine erfundene Schutzkategorie |
| EXO-02 | P0 | Einzelindividuum, Paar, Gruppe, Kolonie; Mengen und Änderungen | Gruppenabgang reduziert Anzahl, ohne Historie zu verlieren |
| EXO-03 | P0 | Artprofil: Haltung, UV/Temperatur/Luftfeuchte, Fütterung, Wasser, Quarantäne | Pflegeplan basiert auf freigegebenem, versioniertem Artprofil |
| EXO-04 | P0 | Schutzstatus und erforderliche Nachweise zeitpunkt- und rechtsraumbezogen | Ein prüfpflichtiges Tier zeigt „Prüfung offen“, nicht blind „legal“ |
| EXO-05 | P0 | Gefahren-/Ausbruchs-/Invasivitätsmerkmale getrennt | Gefährliche oder unionsrechtlich invasive Art wird für normalen Transfer blockiert |
| EXO-06 | P0 | Dokumente zu Herkunft, Kennzeichen, individuellen Fotos | Nachweiskette kann für berechtigte Kontrolle zusammengestellt werden |
| EXO-07 | P1 | Artenschutz-Meldeassistent mit rechtlich differenzierter Anwendbarkeit | Für § 7 Abs. 2 BArtSchV keine pauschale Meldung für Wirbellose |
| EXO-08 | P1 | Zulässige Transporte/Umsetzungen mit erforderlichen Freigaben und Bedingungen | Wechsel von Standort und Besitzstatus bleibt getrennt |
| EXO-09 | P1 | Zucht-/Eier-/Nachzucht-Ereignisse, sofern im Betrieb zulässig | Mengen, Abstammung, relevante Nachweise verknüpfbar |
| EXO-10 | P2/P3 | Spezialmodule für Ex-situ-Ausnahmen, invasive Arten, Gifttiere, internationaler Handel | Nur nach fachlicher/rechtlicher Freigabe produktiv aktivierbar |

**Rechtslogik:** § 7 BArtSchV bezieht sich auf die einschlägige Haltung von Wirbeltieren und ist kein pauschales Meldeformular für alle Wirbellosen. Auch rechtsabhängige Anforderungen an invasiv gelistete Arten, CITES-Bescheinigungen, Kennzeichnung, Gefahrtiere und die sachliche Anwendbarkeit tiergesundheitsrechtlicher Aufzeichnungspflichten müssen getrennt modelliert werden.

## 8. Pflegestellen-Netzwerk als integriertes Modul

### 8.1 Stationsakte

Pro Station: Identität, verantwortliche Person(en), Anschrift/Standort mit Zugriffsbegrenzung, Kontakte, Kompetenzen, geeignete Arten/Größen, Haltungsräume, technische Ausstattung, maximale fachlich geprüfte Kapazitäten, aktuelle Tiere, Veterinärbetreuung, Vertretung, Versicherungen, Verträge, relevante Genehmigungen, Prüftermine, Auflagen und dokumentierte Vorfälle.

### 8.2 Prüf- und Freigabeprozess

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| STA-01 | P0 | Bewerbungs-/Erfassungsbogen mit Einwilligungs-/Informationsbausteinen soweit rechtlich einschlägig | Unvollständige Bewerbung bleibt Entwurf |
| STA-02 | P0 | Fachprüfung: Artkenntnis, praktische Haltung, Notfallkompetenz | Prüfprotokoll enthält Prüfer, Datum, geprüfte Tiergruppen |
| STA-03 | P0 | Standortprüfung: Gehege, Hygienekonzept, Quarantäne, Ausbruchsicherheit | Mängel erhalten Frist, Maßnahmen und Nachkontrolle |
| STA-04 | P0 | Rechtliche Prüfung getrennt von fachlicher Freigabe | „Fachlich geeignet“ kann gleichzeitig „rechtlich nicht freigegeben“ sein |
| STA-05 | P0 | Vertrags-/Versicherungsprüfung vor erster Belegung | Station ohne erforderlichen Nachweis ist nicht buchbar |
| STA-06 | P0 | Freigabe nach Tiergruppe, Kapazität, Auflagen, Gültigkeit | Matching berücksichtigt nur gültig freigegebene Bereiche |
| STA-07 | P0 | Station kann „verfügbar / eingeschränkt / pausiert“ setzen | Pausierte Station erhält keine neuen Anfragen |
| STA-08 | P0 | Eigene mobile Pflegeoberfläche mit nur den zugewiesenen Tieren | Keine fremden Tierheime, Fälle oder sensiblen Angaben sichtbar |
| STA-09 | P1 | Kontrollplan, Rezertifizierung, suspendieren und entziehen | Abgelaufene Freigaben stoppen neue Zuweisungen; bestehende Tiere lösen Prüfung aus |
| STA-10 | P1 | Aufgaben, Auslagen, Fotos und Notfallmeldungen über Stationszugang | Tierheim erhält dokumentierte Rückmeldungen ohne private Messenger |
| STA-11 | P1 | Matching nach Art, aktueller Belastung, Entfernung als Option, Sicherheit, Kompetenzen | Matching ist Vorschlag, kein automatischer Auftrag oder Verwaltungsakt |
| STA-12 | P2 | Mehrere Tierheime je Station mit getrennten Mandatsverhältnissen | Daten und Verträge der Partner sind nicht automatisch gegenseitig sichtbar |

### 8.3 Wichtige Unterscheidung: Drei getrennte Freigaben

- **Fachlich geeignet?** Tierartsachkunde und Standort passen.
- **Rechtlich zulässig?** Genehmigungen, Auflagen und Besitz-/Haltungsberechtigungen sind geklärt.
- **Für dieses konkrete Tier beauftragt/freigegeben?** Der Berechtigte darf diesen konkreten Gewahrsamswechsel veranlassen.

Ein Tierarzt kann fachlich beurteilen. Er erhält dadurch keine hoheitliche Genehmigungsbefugnis. Eine bestehende §-11-Tierheimerlaubnis erstreckt sich nicht automatisch auf private Außenstandorte.

## 9. Rechtliche Fälle, Zuständigkeiten und Dokumentenregeln

### 9.1 Jede Fallart hat ihren eigenen Workflow

| Fallart | Zentrale Fragen | Systemverhalten |
|---|---|---|
| Freiwillige Abgabe | Wer darf abgeben? Wird Eigentum übertragen oder nur verwahrt? | Vertrag/Rechtsstatus prüfen, dann gegebenenfalls vermitteln |
| Fundtier | Fundbehörde, Besitzerermittlung, Fristen, Eigentum | Nicht automatisch nach selbst gesetzter Tierheimfrist freigeben |
| Tierschutzrechtliche Fortnahme | § 16a TierSchG, Unterbringungsauftrag, Entscheidungskompetenz | Keine Weitergabe entgegen Auflagen, Kosten gesondert dokumentieren |
| Strafprozessuale Sicherstellung/Beschlagnahme | §§ 94 ff. StPO, Beweissicherung, zuständige Stelle | Ermittlungsbezogene Daten streng separieren, Vermittlung sperren |
| Artenschutzrechtliche Beschlagnahme/Einziehung | §§ 46/47 BNatSchG, Nachweis, zulässige Verwertung | Nur dokumentierte und berechtigte Entscheidung ermöglicht Übergabe |
| Verletztes geschütztes Wildtier | § 45 Abs. 5 BNatSchG, Meldung/Freilassung | Eigener Wildtierpfad statt normaler Abgabevertrag |
| Invasive Art | VO (EU) 1143/2014 und konkret einschlägige Ausnahmen | Normale Vermittlung/Verbringung grundsätzlich zunächst sperren |
| Interne Tierheim-Umverteilung | Gewahrsams-/Eigentums- und Auftragslage | Bei geklärten Rechten direkt über Transferworkflow |

### 9.2 Funktionsanforderungen an den Rechts- und Dokumentenmotor

| ID | Prio | Anforderung | Akzeptanzkriterium |
|---|---|---|---|
| RECH-01 | P0 | Fallart, Rechtsstatus, verantwortliche Stelle und dokumentierte Entscheidungsbefugnis getrennt | Kein Ein-Feld-Status „beschlagnahmt“ als alleinige Freigabegrundlage |
| RECH-02 | P0 | Sperrregeln für riskante Verlegungen, Vermittlungen und Veröffentlichungen | Fehlende erforderliche Freigabe blockiert Abschluss mit verständlichem Grund |
| RECH-03 | P0 | Checkliste pro Falltyp; Pflicht/bedingt/empfohlen differenziert | Dokumentationslücken sind sichtbar, keine falsche allgemeine Pflichtbehauptung |
| RECH-04 | P0 | Fristen mit Quelle, Auslöser, Zuständigkeit und Erinnerung | Fristberechnung kann überprüft und begründet korrigiert werden |
| RECH-05 | P0 | Generierung von Entwürfen/Protokollen aus Falldaten | Kein automatisch generierter Bescheid wird als amtlich erlassen ausgegeben |
| RECH-06 | P0 | Dateiversion, Ersteller, Prüfer, Status, Zeitpunkt, Herkunft des Dokuments | Alter Stand bleibt rekonstruierbar |
| RECH-07 | P1 | Rechtskataster: Regel, Bundesland, Gemeinde, Artgruppe, Geltungszeitraum, Norm/Quelle | Änderungen wirken nicht rückwirkend unbemerkt auf alte Vorgänge |
| RECH-08 | P1 | Dokument- und Meldeassistent, Vorlagen, Export und Wiedervorlage | Nutzer erkennt Empfänger, Einreichungsweg und Freigabezustand |
| RECH-09 | P2 | Behördenfreigabe im Portal mit klarer Identitäts-/Vertretungsprüfung | Rechtswirkung nur bei geprüftem Verfahren und geeigneter Form |
| RECH-10 | P2 | Nachweisbares Einreichungs-/Zustellungsprotokoll, soweit integriert | Versand wird nicht allein mit rechtlich wirksamer Bekanntgabe gleichgesetzt |
| RECH-11 | P3 | Amtliche Fachverfahrens-Schnittstellen und hoheitliche elektronische Vorgangsbearbeitung | Nur per individueller Behördenvereinbarung, Datenschutz-/Sicherheitsprüfung |

### 9.3 Dokumententypen und Aufbewahrung

Jede Dokumentvorlage soll mindestens haben: stabile ID, Bezeichnung, Versionsnummer, Rechts-/Vertragsbezug, Jurisdiktion, Tier-/Fallart, Status **P / B / E**, Auslöser, Datenfelder, Autor, Prüfer, Freigabeinstanz, vorgeschriebene/vereinbarte Form, Empfänger, Frist, Aufbewahrung, Zugriffsgruppe und nächste Aktion.

**Unterscheidung:** Upload/Kopie ≠ Original; Entwurf ≠ freigegeben; elektronische Unterschrift ≠ automatisch geeignete elektronische Form; technische Speicherung ≠ behördliche Bekanntgabe; Prüfung auf Vollständigkeit ≠ Rechtsberatung.

### 9.4 Ein kritischer Transfer als Akzeptanztest

**Szenario:** Eine behördlich verwahrte geschützte Schlange soll vom Tierheim zu einer Privatstation verlegt werden.

1. Die Tierakte kennt Art, Individualkennung, Quarantänestatus und Sicherheitsklasse.
2. Die Fallakte kennt Behörde, Aktenzeichen, Verwahrungsauftrag und aktuellen Verfügungsstatus.
3. Die Station ist fachlich geeignet, rechtlich zulässig und hat freie Kapazität.
4. Die Software prüft, ob der **konkrete Standortwechsel** vom Auftrag und den erforderlichen Freigaben gedeckt ist.
5. Bis zur positiven Prüfung ist die Aktion **„Übergabe abschließen“ gesperrt**; bloßes Klicken oder ein Tierarztzeugnis löst sie nicht auf.
6. Nach zulässiger Freigabe erstellt das System Übergabeprotokoll, Transportaufgabe und ggf. Meldung/Wiedervorlage.
7. Erst mit bestätigter Übernahme ändert sich der tatsächliche Aufenthaltsort; Eigentümer und hoheitliche Verfügungsbefugnis bleiben unverändert.
8. Alle Beteiligten sehen nur die jeweils notwendigen Informationen.

---

# Teil C – Datenmodell, Technik, Sicherheit und Integrationen

## 10. Fachliches Datenmodell

### 10.1 Unverzichtbare Hauptobjekte

| Objekt | Beispielhafte Attribute und Beziehungen |
|---|---|
| Organisation/Mandant | Tierheim, Verein, Behörde, Praxis, Plattformdienst; Zuständigkeit, Verträge |
| Nutzer/Rolle/Berechtigung | Organisation, Funktion, fallbezogene Freigaben, zeitlicher Umfang |
| Person/Kontakt | Finder, Abgeber, Eigentümer, Vormund/Vertretung, Interessent, Prüfer |
| Tier | ID, Art, Kennzeichen, Geschlecht, Herkunft, Tierartprofil, Lebenslauf |
| Tiergruppe/Kolonie | Gruppen-ID, Zusammensetzung, Mengenänderung, Herkunft, Gehege |
| Fall/Vorgang | Falltyp, Aktenzeichen, Status, Behörde, Beteiligte, Fristen, Rechtsgrund |
| Rechts- und Verfügungsstatus | Eigentümer, tatsächliche Verwahrung, Halter, Zuständigkeit, Einschränkung |
| Standort/Gehege | Organisation, Zone, Kapazität, Tiergruppe, Messwerte, Sicherheit |
| Pflegestelle | Standort, Qualifikation, Auflagen, Genehmigungen, Kapazität, Verträge |
| Aufnahme/Verlegung/Übergabe | Von/bis, Zeitpunkt, Bestätigung, Transport, Freigabe, Nachweis |
| Pflege-/Medizinereignis | Parameter, Maßnahme, Beobachtung, Anweisung, behandelnde Person |
| Aufgabe/Termin | Zuweisung, Frist, Wiederholung, Risiko, Erledigung |
| Dokument/Version | Quelle, Typ, Originalstatus, Prüfer, Zugriff, Aufbewahrung |
| Kosten/Leistung/Beleg | Kostenträger, Rechnungsempfänger, Betrag, Periode, Freigabe |
| Audit-Ereignis | Akteur, Zeit, Handlung, Objekt, Änderung, Berechtigungsgrund |
| Rechtsregel/Vorlage | Quelle, Jurisdiktion, Gültigkeit, Auslöser, Status, Versionshistorie |

### 10.2 Zwingende fachliche Beziehungen

- **Ein Vorgang – mehrere Tiere** und **ein Tier – mehrere Vorgänge**.
- **Ein Tier – viele Ortswechsel**, aber genau **ein aktueller bestätigter Aufenthaltsort**, soweit individuell führbar.
- **Eine Person – mehrere Rollen**; Rollen gelten nur im jeweiligen Fall und Zeitraum.
- **Eine Station – mehrere Gehege und Freigabeumfänge**; Belegung berücksichtigt konkrete Beschränkungen.
- **Ein Dokument – mehrere referenzierte Tiere/Fälle**, aber klar definierte Zugriffsentscheidung pro Abruf.
- **Ein Rechtsstatus – zeitlich gültige Historie**; alte Entscheidungen werden nicht überschrieben.
- **Eine Tiergruppe – veränderliche Anzahl**, mit nachvollziehbaren Mengenbewegungen und ggf. Aufspaltung.

### 10.3 Datenqualität und Migration

- Pflichtfeld nur, wenn für die jeweilige Aktion nötig; „nicht bekannt“, „nicht geprüft“ und „nicht anwendbar“ separat.
- Dublettenprüfung mit Bestätigung durch Menschen, keine stille Zusammenführung von Personen oder Fällen.
- Import aus CSV/XLSX, strukturierten Exporten und Dokumentenlisten mit Protokoll der Feldzuordnung.
- Originaldateien beim Import möglichst erhalten; fehlerhafte Einträge in Korrekturliste mit verantwortlicher Person.
- Mindestens ein vollständiger Export aller Daten und Dokumente des Tierheims in vereinbarten, dokumentierten Formaten; keine Abhängigkeit von einem Hersteller für die Datenrückgabe.

## 11. Sicherheit, Datenschutz und behördenbezogene Berechtigungen

### 11.1 Grundprinzipien

1. **Mandantentrennung:** Daten anderer Tierheime, Vereine und Behörden sind standardmäßig nicht sichtbar.
2. **Rollen + Attribute:** Berechtigung nach Rolle, Organisation, Fallzuordnung, Datentyp und Zweck; nicht nur „Administrator ja/nein“.
3. **Need-to-know:** Private Pflegestellen erhalten Tierpflege- und Notfallinformationen, nicht gesamte Behörden- oder personenbezogene Akten.
4. **Prüfbarer Zugriff:** Zeit und Benutzer für Anzeigen, Herunterladen, Änderungen, Freigaben; Protokolle gegen Manipulation schützen.
5. **Technische Administrationsrolle ≠ Fachzugang:** Support-Zugriff nur kontrolliert, begründet, protokolliert und soweit nötig.
6. **Aufbewahrung und Löschung:** Mit Rechtsgrund, Sperr- und Löschkonzept, getrennten Fristen pro Dokumentart; keine pauschale Einheitsfrist.
7. **Datenschutzorganisation:** Verzeichnis von Verarbeitungstätigkeiten, je nach Rollenverteilung AVV/Art.-26-Vereinbarung, Betroffenenrechte, ggf. DSFA vor riskanten Verfahren.
8. **Vorfallmanagement:** Meldewege, Reaktionsverantwortliche, Sicherung von Beweisen, Wiederherstellung.

### 11.2 Rollenmatrix – vereinfachter Zielzustand

**Legende:** V = Vollzugriff in eigenen Zuständigkeiten; B = bearbeiten; L = lesen; – = kein automatischer Zugriff.

| Datenbereich | Leitung | Tierpflege | Pflegestelle | Tierarzt | Zugeordnete Behörde | Plattform-Support |
|---|---|---|---|---|---|---|
| Tierstamm-/Pflegeakte | V | B | B (zugewiesen) | L/B (medizinisch) | L (erforderlich) | – |
| Medizinische Befunde | V mit Bedarf | L/B nach Aufgabe | L der Anweisungen | B | L bei Befugnis | – |
| Kontakt-/Adressdaten Dritter | V mit Bedarf | begrenzt | – / eng begrenzt | begrenzt | nur nach Rechtsgrundlage | – |
| Ermittlungs-/Verfahrensdetails | je Fall begrenzt | – | – | nur erforderliche Auszüge | V in eigenen Verfahren | – |
| Stationsfreigaben/Verträge | V | L bei Bedarf | eigene | prüfbezogen | fallbezogen | – |
| Belege/Finanzen | V | begrenzt | eigene Auslagen | eigene Leistungen | fallbezogene Abrechnung | – |
| System- und Auditverwaltung | berechtigte Verwaltung | – | – | – | falls vereinbart begrenzt | technisch kontrolliert |

Die Matrix ist ein **Entwurf**; verbindliche Zugriffsrechte sind pro Verarbeitungstätigkeit mit den beteiligten Verantwortlichen und Behörden zu definieren. Für Polizei und Strafverfolgung können besondere Datenschutzregime gelten.

### 11.3 Nichtfunktionale Sicherheitsanforderungen

| ID | Anforderung | Ziel-/Abnahmekriterium |
|---|---|---|
| SEC-01 | MFA für sensible Rollen und alle Administrationskonten | Ohne zweiten Faktor kein Zugang zu Admin-/Behördenrolle |
| SEC-02 | Transportverschlüsselung; geeignete Verschlüsselung gespeicherter Daten/Backups | Dokumentiertes Schlüssel- und Schutzkonzept, Test der Wiederherstellung |
| SEC-03 | Kontrollierte Mandanten- und Falltrennung | Automatisierte Tests zeigen keine Cross-Tenant-Leaks |
| SEC-04 | Auditprotokolle für kritische Änderungen, Exporte und Freigaben | Prüfer kann vollständigen Verlauf ohne stilles Überschreiben nachvollziehen |
| SEC-05 | Security Development Lifecycle und externe Prüfung vor Behördenpilot | Bedrohungsmodell, Abhängigkeitsscans, Penetrationstest mit Mängelverfolgung |
| SEC-06 | Backup, Restore, definierte RPO/RTO | Wiederherstellung regelmäßig praktisch getestet |
| SEC-07 | EU/EWR-Hosting als Pilot-Präferenz mit geklärten Unterauftragnehmern | Hosting-/Drittlandübermittlung und Verträge dokumentiert |
| SEC-08 | SSO/OIDC/SAML optional für größere Organisationen | Erst mit Partnerbedarf, nicht Voraussetzung für kleine Tierheime |
| SEC-09 | Datenexport, Aufbewahrungs- und Löschkonzept | Export und fristgerechte Lösch-/Sperrabläufe testbar |
| SEC-10 | Barrierefreiheitsprüfung | Tastatur-/Screenreader-Tests und dokumentierte Mängelbehebung |

**Orientierung:** BSI IT-Grundschutz, Datenschutzgrundsätze der DSGVO, die für öffentliche Stellen geltende Barrierefreiheitsordnung sowie die vertraglichen Sicherheitsanforderungen der konkreten beteiligten Stellen. Eine pauschale Aussage „BSI-zertifiziert“ darf ohne tatsächlichen Nachweis nicht verwendet werden.

## 12. Systemleistung, Zuverlässigkeit und Betriebsführung

### 12.1 Zu vereinbarende Serviceziele (Produktziele, keine Rechtsvorgaben)

| Merkmal | Ziel für ersten produktiven Pilot |
|---|---|
| Verfügbarkeit | Zielwert 99,5 % pro Kalendermonat, Wartungsfenster separat vereinbart |
| Navigation | Zentrale Listen bei typischer Pilotlast im Normalfall unter 2 Sekunden, Suchantworten möglichst unter 3 Sekunden |
| Mobilbetrieb | Kernaktionen auf gebräuchlichen Smartphone-Bildschirmen ohne horizontales Scrollen |
| Notfallzugriff | Aktuelle Notfallkontakte, Tier-ID und Aufenthaltsort über abgesicherten Notfallplan abrufbar |
| Datensicherung | Täglich mindestens ein verschlüsseltes Backup; Wiederherstellung regelmäßig testbar |
| Beispiel-RPO/RTO | Pilotziel RPO ≤ 24 h / RTO ≤ 8 h; bei kritischen behördlichen Prozessen gesondert erheblich strengere Werte prüfen |
| Monitoring | Systemstatus, Fehlerquote, Sicherheitsereignisse und relevante Integrationsausfälle überwacht |
| Support | Ticketkanal und definierte Verantwortliche; Notfälle betreffen Tierheim-Notfallkette, nicht nur Software-Support |

*Die Zahlen sind vorgeschlagene Verhandlungs- und Abnahmewerte. Sie müssen anhand realer Ressourcen und Risikobewertung abgestimmt werden.*

### 12.2 Ausfallverfahren

Wenn Internet oder System ausfallen, muss das Tierheim weiter Tiere versorgen können. Dafür sind ein vorher definierter Notfallbetrieb, abrufbare Notfallkontakte und ein papier-/dateigestütztes Ausweichprotokoll mit späterer, gekennzeichneter Nachtragung vorzusehen. **Offline-Erfassung mit späterer Synchronisation** ist P1, sofern sicherheitstechnisch beherrschbar; Konflikte dürfen nie stillschweigend überschrieben werden.

## 13. Integrationen und offene Schnittstellen

| Integration | Prio | Ziel / Grenze |
|---|---|---|
| CSV/Excel-Import und -Export | P0 | Bestehende Tier- und Kontaktlisten ohne Voll-Neuerfassung übernehmen |
| PDF-Export von Akten/Protokollen | P0 | Berechtigte Zusammenarbeit auch ohne Nutzerkonto ermöglichen |
| Kalender (ICS) / E-Mail-Benachrichtigungen | P0/P1 | Termine und Erinnerungen ohne doppeltes Eintragen |
| Website-Tiervermittlung | P1 | Nur freigegebene öffentliche Tierdaten synchronisieren |
| E-Mail-Eingang/Zuordnung | P1 | Nachrichten mit nachvollziehbarem Bezug und datenschutzgerechtem Zugriff |
| Tierarzt-/Labor-Dokumentenimport | P1 | Befunde mit klarer Herkunft und unverändertem Original |
| Buchhaltung / DATEV-kompatibler Export | P1 | Abstimmung mit gewähltem Buchhaltungssystem |
| Elektronische Rechnung / XRechnung | P1/P2 | Wo erforderlich und technisch angeboten; Empfangsweg je Auftraggeber prüfen |
| Offene API / Webhooks | P1 | Dokumentierte, authentifizierte Ereignisse mit Mandantentrennung |
| Behörden-Fachverfahren / eAkte / Postfächer | P2/P3 | Keine erfundenen Standard-Schnittstellen; nur bei bestätigter Verfügbarkeit und Vereinbarung |
| Artenschutz-Referenzdaten | P1/P2 | Quellen-/Versionsdaten mit fachlicher Freigabe; keine unkontrollierten Statusentscheidungen |
| Transponder-/QR-Code/Etikettendruck | P1 | Zeitersparnis im Tierheim; QR-Code offenbart keine sensiblen Angaben |
| Sensoren für Terrarientechnik | P2 | Messdaten inklusive Kalibrierung/Fehlerzustand, kein Ersatz für Tierkontrollen |

Es darf keinen Zwang geben, alle Integrationen zu aktivieren. Jede Einrichtung entscheidet pro Schnittstelle und Empfänger über die rechtlich zulässigen Datenflüsse.

---

# Teil D – Prozessdesign und reale Akzeptanz

## 14. Fünf End-to-End-Prozesse, die zuerst perfekt funktionieren müssen

### Prozess 1: Ein normales Tier wird aufgenommen

**Start:** Tierheim erhält eine Abgabeanfrage oder ein Fundtier.  
**Schritte:** Anfrage anlegen → Abgabe-/Fundstatus wählen → Person und Herkunft dokumentieren → Tier erfassen → Foto und Erstzustand → Platz wählen → Quarantäne/Pflegeaufgaben anlegen → erforderliche Unterlagen erzeugen → Eingang bestätigen.  
**Ergebnis:** Tier erscheint sofort in Belegung und Tagesliste; Papierunterlagen können je nach Bedarf ausgedruckt werden.  
**Akzeptanz:** Kein Eintrag in drei unterschiedlichen Listen nötig, kein fehlender Ort, keine ungeklärte Zuordnung ohne Warnung.

### Prozess 2: Ein Tierpfleger startet seine Schicht

**Start:** Anmeldung am Smartphone oder gemeinsamen, abgesicherten Arbeitsgerät.  
**Schritte:** „Heute bei mir“ öffnen → priorisierte Aufgaben ansehen → Fütterung/Reinigung bestätigen → Messwert/Foto ergänzen → Auffälligkeit melden → Aufgabe ggf. an Tierarzt/Leitung weiterleiten.  
**Ergebnis:** Aktuelle Tierakte und Leitungsübersicht, ohne separate WhatsApp-Nachricht oder Zettel.  
**Akzeptanz:** Standard-Pflegeeintrag mit wenigen Interaktionen, auch bei vielen Tieren; keine Berichte ohne konkrete Aufgabe.

### Prozess 3: Die Leitung muss kurzfristig Platz schaffen

**Start:** Belegung erreicht Kapazitätsgrenze.  
**Schritte:** Nach Tiergruppe filtern → freie interne Gehege und gültig freigegebene Pflegestellen anzeigen → Eignung und Rechtsstatus prüfen → Transfer vorbereiten → notwendige Freigaben einholen → Transport und Übergabe protokollieren.  
**Ergebnis:** Standortwechsel rechtssicher dokumentiert und Kapazität aktualisiert.  
**Akzeptanz:** Ein fachlich passender Platz allein darf eine rechtlich erforderliche Freigabe **nicht** umgehen.

### Prozess 4: Eine private Station meldet einen Notfall

**Start:** Ein Tier ist schwer krank oder entweicht.  
**Schritte:** „Notfall melden“ → Art und Tier-ID vorbefüllt → vordefinierte zuständige Notfallkette anzeigen → Meldung mit Zeit/Ort → Sofortaufgabe und Dokumentation → Nachbearbeitung durch zuständige Personen.  
**Ergebnis:** Keine Unklarheit, wen die Station kontaktieren muss; Ereignis bleibt in der Tierakte dokumentiert.  
**Akzeptanz:** Offline-/Systemausfallkontaktdaten existieren; Software ersetzt keine sofort notwendige reale Hilfe.

### Prozess 5: Ein Bericht für eine Behörde wird angefordert

**Start:** Zuständige Behörde verlangt Auskunft über beauftragte Unterbringung.  
**Schritte:** Fall und Berechtigung auswählen → erforderliche Berichtsperiode → relevante Tier-/Übergabe-/Pflege- und Kosteninformationen prüfen → schutzbedürftige Inhalte aussparen → versioniertes Dossier exportieren oder später im sicheren Portal teilen.  
**Ergebnis:** Prüffähiger, datensparsamer Bericht ohne ungefilterten Gesamtdatenexport.  
**Akzeptanz:** Unbeteiligte Tiere, Personen und Ermittlungsdaten sind nicht enthalten.

## 15. Behördenakzeptanz: Was nachweislich vorhanden sein muss

Behörden nehmen eine Plattform nicht allein deswegen an, weil sie digital ist. Vor einer tatsächlichen Nutzung durch eine konkrete Dienststelle sind mindestens diese Punkte im Rahmen ihrer jeweiligen Zuständigkeit zu klären:

1. **Klare Zweckbestimmung:** Welche konkrete Tätigkeit soll unterstützt werden (Auftrag, Statusabfrage, Unterbringung, Rechnung, Fachverfahren)?
2. **Zuständigkeit und Form:** Wer ist zur Eingabe, Mitzeichnung, Freigabe und rechtswirksamen Entscheidung berechtigt? Welche formellen Vorgaben gelten?
3. **Rechtliche Grundlage des Datenaustauschs:** Datenkategorien, Empfänger, Zweckbindung, Datenschutzregime, Protokollierung.
4. **Beschaffung/Vertrag:** Nutzungsbedingungen, Vergabe-/Beschaffungsanforderungen, Auftragsverarbeitung bzw. Verantwortlichkeiten, Haftung und Verfügbarkeit.
5. **IT-Sicherheit:** Dokumentierte Architektur, technische und organisatorische Maßnahmen, technische Prüfung, Berechtigungstests, Incident-Management.
6. **Barrierefreiheit:** Prüfnachweise entsprechend den für die jeweilige öffentliche Stelle geltenden Anforderungen.
7. **Interoperabilität:** Export und, soweit vorhanden, abgestimmte Schnittstellen; kein Zwang, behördliche eAkten vollständig zu ersetzen.
8. **Betrieb und Verantwortliche:** Support, Störungsmanagement, Backup/Restore, Datenrückgabe, geplante Änderungen.
9. **Fachlicher Pilot:** Echtes Testverfahren mit eigenen berechtigten Sachbearbeitern und schriftlicher Abnahme.

**Empfohlene Reihenfolge der Behördenanbindung:**

- **Stufe B0:** Tierheim exportiert saubere Dossiers für bestehende behördliche Übermittlungswege.
- **Stufe B1:** Zuständige Behörde erhält nach Vereinbarung einen minimalen, fallbezogenen lesenden Zugang.
- **Stufe B2:** Die Behörde kann fallbezogene Nachfragen oder Auftragsinformationen zurückspielen; Verantwortlichkeiten sind vereinbart.
- **Stufe B3:** Digitale Freigabe oder Einreichung mit geprüfter Form, Identität und Rechtswirkung.
- **Stufe B4:** Fachverfahrensintegration, erst wenn Schnittstelle, Finanzierung und Zuständigkeit tatsächlich vorhanden sind.

## 16. Nutzungsakzeptanz der Tierheime: Nicht nur Funktionen, sondern Einführung

### 16.1 Verbindliche Beteiligung der Beschäftigten

Vor dem Bau werden mindestens folgende reale Aufgaben gemeinsam mit dem Pilot-Tierheim beobachtet: morgendliche Schichtübergabe, Aufnahme, Fütterung, tierärztliche Koordination, Fundtierkommunikation, Vermittlung, Monatsabrechnung und behördliche Auskunft. Der Zielprozess wird mit Tierpflege, Büro und Leitung **gemeinsam** entworfen.

### 16.2 Verpflichtender Pilot- und Schulungsplan

| Schritt | Inhalt | Abnahmekriterium |
|---|---|---|
| 1. Ausgangslage | Bestehende Listen, Formulare, Zuständigkeiten, Zeitaufwände, Fehlerpunkte erfassen | Referenzwerte dokumentiert |
| 2. Datenimport | Realdaten bereinigen, Testimport, Vollständigkeitskontrolle | Pilot-Team bestätigt korrekte Stichproben |
| 3. Konfiguration | Tiergruppen, Räume, Rollen, Vorlagen, Arbeitszeiten, Berechtigungen | Keine täglichen Prozesse ohne Zuständige |
| 4. Schulung | Kurze rollenbezogene Übungen an echten Abläufen, plus Notfallplan | Mitarbeitende bewältigen Kernaufgaben ohne Hilfe |
| 5. Parallelbetrieb | Alte und neue Abläufe begrenzt, klar definierten Zeitraum parallel | Abweichungen aufgeklärt, keine Datenlücken |
| 6. Startfreigabe | Leitung, Fachverantwortliche, Datenschutz/IT nach Zuständigkeit | Schriftlicher Go-live-Entscheid mit offenen Restpunkten |
| 7. Nachsteuerung | Feedbackrunden, priorisierte Fehlerliste, Nutzungsmetriken | Verbesserungen dokumentiert und getestet |

### 16.3 Kennzahlen, die wirkliche Nutzung belegen

Die folgenden **Zielwerte** sind Pilotvorschläge, keine gesetzlichen Standards und keine Versprechen:

| Kennzahl | Messmethode | Beispiel-Ziel nach Stabilisierung |
|---|---|---|
| Erfassungsquote | Anteil neuer Tiere mit digitaler Tierakte | ≥ 95 % |
| Standortvollständigkeit | Aktive Tiere mit bestätigtem aktuellem Ort | 100 % |
| Pflege-Dokumentation | Fällige Kernaufgaben mit Status | ≥ 95 % |
| Doppelpflege | Anteil der Vorgänge, die parallel manuell in zweitem System nacherfasst werden | Deutliche Reduktion, Ziel ≤ 10 % |
| Aufnahmezeit | Median vom Start bis betriebsbereiter Aufnahme | Gegen Pilot-Ausgangswert messbar sinkend |
| Fehler/Blocker | Kritische falsch freigegebene Übergaben | 0 in Tests und Pilotbetrieb |
| Mitarbeitenden-Nutzung | Wöchentliche aktive berechtigte Nutzer in definierten Rollen | ≥ 80 % der planmäßig aktiven Personen |
| Zeit für Behördenauskunft | Median bis vollständigem, geprüften Dossier | Gegen Ausgangswert deutlich sinkend |
| Zufriedenheit | Kurze anonyme Befragung pro Rolle | Trend zu besserer Verständlichkeit/Nutzbarkeit |

**Wichtig:** Nicht die Zahl aller Klicks messen, sondern ob Arbeit zuverlässiger, schneller und sicherer erledigt wird. Personenbezogenes Leistungsmonitoring ist datenschutz- und arbeitsrechtlich separat zu prüfen.

## 17. Nutzerfreundliche Grundeinstellungen

- **Keine Pflicht zur Nutzung aller Module.** Ein kleines Tierheim startet mit Tierakte, Heute-Liste und Belegung.
- **Rollenprofile sind vorkonfiguriert**, individuell feinjustierbar.
- **Exoteninformationen erscheinen nur**, wenn die Tiergruppe oder Fallart das verlangt.
- **Behördliche Spezialfelder sind standardmäßig zugeklappt**, solange sie nicht relevant sind.
- **Vermittlung nur für freigegebene Tiere sichtbar.** Ein gesperrter Fall zeigt den Grund und zuständigen nächsten Prüfschritt.
- **Dokumentvorlagen folgen dem Vorgang**, keine manuelle Suche durch ein riesiges Formulararchiv.
- **Rechtliche Prüfungen sind erklärbar.** Anzeige von Quelle, Geltungsraum, Prüfer und Stand.
- **Keine irreführende Automatik.** „Vorschlag“ heißt Vorschlag, „geprüft“ heißt mit Person/Datum geprüft, „amtlich erlassen“ nur nach tatsächlich zulässigem Verfahren.
- **Gute Standardberichte statt frei konfigurierbarer BI-Komplexität** im ersten Release.

---

# Teil E – Umsetzungsplan, Tests und Entscheidungen

## 18. Konkreter MVP-Zuschnitt für die Entwicklung

### 18.1 Pilot-Release „Tierheim-Kernbetrieb“ – P0

**In der ersten tatsächlich einsetzbaren Version enthalten:**

- Rollenbasierte Anmeldung und Mandantenschutz.
- Tier-/Gruppenakte, Aufnahmeassistent, Fotos, Kontakt- und Fallverknüpfung.
- Aufenthaltsort, Gehege, Kapazität, Quarantäne, Übergabeverlauf.
- Pflege-/Fütterungsaufgaben, Beobachtungen, Befunde/Anweisungen, Medikamentengabe-Dokumentation.
- Tagesliste, Aufgabenverwaltung, Eskalation schwerer Vorfälle.
- Dokumentenablage und einfache Protokollvorlagen, grundlegende rechtliche Status-/Sperrlogik.
- Einfache Kostenbelege, Kostenstellen und CSV/PDF-Berichte.
- Stationsakte, dreistufige Freigabe, Pflegezugang, Transfer-/Übernahmeprotokoll.
- Import, Export, Backups, Audit, Datenschutz-/Sicherheitsgrundlagen.

**Bewusst nicht enthalten:** Vollständige Buchhaltung, Behördenbescheide rechtswirksam erlassen, allgemeiner Polizei-/Zoll-Zugriff, automatische Rechtsentscheidungen, invasiv-/Gefahrtier-Sonderfälle ohne Spezialfreigabe, bundesweite Echtzeitkapazitätsbörse.

### 18.2 Erweiterung P1 – Vollständiger Tierheim-Betriebsalltag

Vermittlungsmanagement und Website-Anbindung, Fundtier-Fristen/Kommunikation, Ehrenamts- und Schichtplanung, Lager, Belege und Rechnungen, Spenden/Fördermittel, bessere Berichtsvorlagen, mobile Offline-Unterstützung soweit sicher, mehrere Tierheime und Stationen, selektive Integrationen.

### 18.3 Erweiterung P2 – Behördenkooperation

Fallbezogenes externes Portal, sichere Dokumentenanforderungen, definierte Lesefreigaben, Datenaustausch, formale Freigaben nur bei Recht-/Formprüfung, Datenschutz-/Vergabe-/IT-Sicherheitsabnahme mit beteiligten Dienststellen.

### 18.4 Erweiterung P3 – Spezial- und Skalierungsfunktionen

Komplexe Straf-/Artenschutzfälle, mehrstufiges Behördenrouting, Spezialregelwerke für invasive/Gefahrtiere, amtliche Schnittstellen, grenzüberschreitende Verbringung, umfangreiche Sensor- und Statistikmodule, optionale regelbasierte Assistenz mit menschlicher Letztentscheidung.

## 19. Testkatalog – Definition of Done

**Jede Funktion ist erst fertig, wenn:**

1. Sie in der richtigen Rolle auf Desktop und Smartphone funktioniert.
2. Die Tests Erfolg, Fehler, fehlende Pflichtdaten, unterbrochene Sitzung und unberechtigten Zugriff abdecken.
3. Das Ergebnis in der Tier-/Fallhistorie nachvollziehbar ist.
4. Export und berechtigter Zugriff funktionieren; fremde Nutzer können es nicht sehen.
5. Ein Mitglied des Pilot-Tierheimteams den praktischen Nutzen an einem konkreten Fall bestätigt.
6. Bei rechtlich relevanter Funktion Auslöser, Prüfer, Freigabe und Sperrverhalten dokumentiert sind.
7. Die Software keinen scheinbar gültigen Behördenakt oder unzulässigen Transfer allein durch Klick erzeugt.

### 19.1 Pflichttests vor Go-live

| Testfall | Erwartetes Ergebnis |
|---|---|
| T-01 Normale Tieraufnahme | Tier erscheint im richtigen Gehege und auf Tagesliste |
| T-02 Gruppenaufnahme 25 Wirbellose | Gruppe, Menge, Teilabgang und Bestand stimmen |
| T-03 Unbekannte Art | Keine unberechtigte automatische Artenschutzfreigabe |
| T-04 Abgelaufene Stationsfreigabe | Keine neue Zuweisung; offene Bestandsprüfung für bereits untergebrachte Tiere |
| T-05 Quarantäne | Transfer nur über passenden Freigabepfad |
| T-06 Behördlich verwahrtes Tier | Ohne erforderliche Zustimmung keine Übergabeabschlussaktion |
| T-07 Falscher Mandant | Keine Treffer in Suche, API, Export, Dateizugriff |
| T-08 Pflegestelle | Sie sieht nur eigene Tiere und beauftragte Pflegeinformationen |
| T-09 Medizinischer Vorfall | Notfallkette ausgelöst und Ereignis dokumentiert |
| T-10 Fundtier | Keine automatische Eigentums-/Vermittlungsfreigabe nach pauschaler Heimfrist |
| T-11 Dokumentrevision | Alte und neue Version sind nachvollziehbar |
| T-12 Kostenabrechnung | Auftraggeber, Kostenträger und Rechnungsempfänger bleiben getrennt |
| T-13 Datenimport | Fehlerprotokoll, kontrollierte Korrektur, Stichprobe bestanden |
| T-14 Systemausfall/Restore | Notfallablauf bekannt und Restore-Test bestanden |
| T-15 Barrierefreiheit | Kernprozess mit Tastatur und Screenreader nutzbar |
| T-16 Öffentliche Vermittlungsseite | Keine geschützten personenbezogenen oder verfahrensgesperrten Daten |

## 20. Projektorganisation und notwendige Zuständigkeiten

| Rolle | Erwartete Verantwortung |
|---|---|
| Projekt-/Product-Owner | Priorisierung, Budget, Gesamtziel, Entscheidungskriterien |
| Tierheimleitung | Prozessverantwortung, Pilotabnahme, Organisation des Personaleinsatzes |
| Key User Tierpflege | Pflege-, Gehege- und Tagesabläufe prüfen |
| Key User Verwaltung | Aufnahme, Kontakte, Fund, Vermittlung, Kosten prüfen |
| Veterinärmedizinische Fachberatung | Medizinische Templates und Freigabe-/Notfallgrenzen prüfen |
| Artenschutz-/Rechtsberatung | Rechtskataster, Sperrregeln, Formanforderungen prüfen |
| Datenschutzverantwortliche | Rollen, Datenfluss, Verträge, Löschkonzept, ggf. DSFA |
| IT-Sicherheit/Entwicklung | Architektur, Zugriffsschutz, Tests, Release- und Ausfallkonzept |
| Stationskoordination | Prüfverfahren, Kapazität, Schulung und Nachkontrolle |
| Behördlicher Ansprechpartner (später) | Praktischen Bedarf und zulässige Schnittstellen bestätigen |

## 21. Risiken und Gegenmaßnahmen

| Risiko | Auswirkung | Gegenmaßnahme |
|---|---|---|
| Zu viele Funktionen in Version 1 | Hohe Kosten, niedrige Nutzung | P0 strikt begrenzen, progressive Oberfläche, Pilotnutzer priorisieren |
| Mitarbeiter arbeiten weiter mit Zetteln | Daten unvollständig | An echten Abläufen testen, kurze Wege, Rollenstartseiten, klare Einführung |
| Rechtliche Überautomatisierung | Unzulässige Weitergabe/Bescheide | Menschliche Freigabe, geprüfte Regeln, Sperren und nachweisbare Quellen |
| Unklare Tierheim-/Stationsverantwortung | Haftung, organisatorische Konflikte | Rollen, Verträge, reale Zuständigkeiten vor Pilotbeginn klären |
| Leck sensibler Behörden-/Personendaten | Vertrauensverlust, Rechtsverstöße | Fallbezogene Rechte, Mandantentrennung, Tests, Datensparsamkeit |
| Unzureichende Stammdaten | Schlechte Berichte und Pflege | Mindestdaten, Plausibilität, Importprüfung, Korrekturliste |
| Fehlende Finanzierungszusage | Pflegekosten bleiben offen | Kostenträger und Rechnungsadressat explizit, Kostenfreigaben |
| Fehlende Tierarzt-/Notfallvertretung | Tierschutzrisiko | 24/7-Notfallkette im Betrieb, klare Eskalation außerhalb der Software |
| Systemausfall | Versorgung/Koordination erschwert | Notfallbetrieb, Backup-/Restore-Tests, dokumentierte Reaktion |
| Öffentliche Behörde verlangt Fachverfahrenstauglichkeit | Projekt verzögert | Behördenportal erst nach Pilot und separater formaler Abnahme |

## 22. Messbare Entscheidungspunkte und Freigabegates

**Gate G0 – Konzeption vollständig:** Pilot-Tierheim benannt; Tätigkeiten, Arten, Rechts- und Datenschutzkonzept, Verantwortliche, Budget und Abnahmeverfahren vereinbart.  
**Gate G1 – Kernentwicklung abnahmebereit:** Testfälle T-01 bis T-16 für den vereinbarten Pilotumfang bestanden; keine offenen kritischen Sicherheitsmängel.  
**Gate G2 – Tierheim-Go-live:** Datenimport abgenommen; Kernprozesse geschult; Notfallbetrieb geübt; Betrieb und Support verbindlich.  
**Gate G3 – Netzwerkerweiterung:** Erste Pflegestellen fachlich/rechtlich/fallbezogen geprüft und vertraglich eingebunden; keine ungeklärten Übergaben.  
**Gate G4 – Behördenzugang:** Konkrete Dienststelle, Daten- und Rechtsgrundlage, Rollen, IT-Sicherheit, Barrierefreiheit und Vertraglichkeit geprüft; formale Abnahme liegt vor.  
**Gate G5 – Mehrere Mandanten/Bundesländer:** Rechtliche Konfiguration und Datentrennung nachweislich getestet; Support und Governance skalierbar.

## 23. Offene Produktentscheidungen für Workshops mit dem Pilot-Tierheim

Die folgenden Fragen sollen nicht den Projektstart blockieren, sondern **vor verbindlicher Implementierung** geklärt werden:

1. Welche Arten und wie viele Tiere nimmt das Pilot-Tierheim heute tatsächlich auf?
2. Welche drei Prozesse kosten dem Team heute die meiste Zeit?
3. Welche Altsysteme, Excel-Listen, Dokumentenvorlagen und Finanzsoftware werden verwendet?
4. Wie viele Mitarbeitende, Schichten, Ehrenamtliche und Geräte gibt es?
5. Welche Daten müssen tatsächlich offline verfügbar sein?
6. Welche gesetzlichen/vertraglichen Meldungen sind für die örtlichen Tierarten und Betriebsabläufe relevant?
7. Wie läuft die Beauftragung durch Fundbehörden und Veterinäramt derzeit praktisch?
8. Welche Tierarztpraxen und Transportpersonen arbeiten verbindlich mit?
9. Welche Pflegestellen werden als erste eingebunden, und was dürfen sie tatsächlich aufnehmen?
10. Welche Kennzahlen und Berichte verwendet die Tierheimleitung monatlich?
11. Wer wird rechtlich Verantwortlicher für welche Datenverarbeitung?
12. Welche Dokumente benötigen eine besondere Form, Unterschrift oder Übermittlungsart?
13. Welche Aufgaben darf die Software nur vorbereiten, aber nicht vollziehen?
14. Welche konkrete Behörde wäre später zu einem begrenzten Lesepilot bereit?

## 24. Beschaffungs- und Annahmekriterien für Tierheime und Behörden

Für Angebote, Förderanträge und spätere Ausschreibungsunterlagen empfiehlt sich eine **Nachweismatrix**. Ein Anbieter bzw. das Projektteam sollte pro Anforderung ID, Umsetzung, Demo, Testergebnis, Konfigurationsbedarf, Preis-/Lizenzwirkung, Betriebsverantwortlichen und Einschränkungen dokumentieren.

Mindestens nachweisbar sein sollten:

- **Funktional:** Tieraufnahme, Bestandsort, Pflege, Fall-/Rechtsstatus, Kosten, Stationszuweisung, Unterlagen, sichere Exporte.
- **Benutzbar:** echte Tierheimrollen bestehen ihre Übungsszenarien ohne unzumutbare Schulung; mobil und barrierearm.
- **Rechtlich sauber:** dokumentierte Rollen, korrekte Freigaben, keine scheinamtlichen Entscheidungen, Versions- und Rechtsquellenkonzept.
- **Sicher:** Datenschutzvereinbarungen, MFA, Mandantentests, Audit, Backups, Schwachstellentests, Notfallprozess.
- **Betrieblich:** Support, Betriebskosten, Updatepolitik, Datenportabilität, Exit-/Datenrückgabe, mögliche On-Premises-/Hostinganforderungen im Behördenfall separat geklärt.
- **Nachhaltig:** realistische Einführungskosten, Ressourcen für Pflege von Rechtsregeln und Vorlagen, kein unfinanziertes Versprechen automatischer Rechtsaktualisierung.

---

# Teil F – Quellenbasis, Grenzen und Empfehlung

## 25. Herkunft und Stand der Anforderungen

### 25.1 Aus den vorliegenden Projektunterlagen übernommen

**Ausgangsdokument A:** „Rechts- und Dokumentationspflichten für Tierheime mit exotischen Tieren in Deutschland“ (Rechtsstand im Dokument 23.10.2026). Übernommen wurden die Trennung von Betriebs-, Tier-, Behörden-, Register- und Kontrollakten, die Fallgruppen, die P/B/E-Unterscheidung und die besondere Beachtung von Artenschutz, Invasivität, Transport und Behördenmaßnahmen.

**Ausgangsdokument B:** „Rechtliche und organisatorische Übersicht – Dezentrales Pflegestellennetzwerk für Reptilien, Amphibien und Wirbellose“ (16.11.2026). Übernommen wurden beide Trägermodelle, die Empfehlung des Tierheim-Hybridpiloten, die drei getrennten Stations-/Fallfreigaben sowie die Trennung von Eigentum, Gewahrsam, Halter und Verfügungsberechtigung.

### 25.2 Zusätzliche Produktentscheidungen dieses Dokuments

Die modulare Navigation, Anforderungs-IDs, Prioritäten, Akzeptanztests, KPI-Zielwerte, technische Serviceziele, Einführungsphasen und Dashboard-Beispiele sind **neu vorgeschlagene fachliche Produktanforderungen**. Sie folgen nicht unmittelbar aus den beiden Rechtsübersichten und sollten mit dem Pilot-Tierheim validiert werden.

### 25.3 Externe Prüfquellen (Auswahl, amtliche Quellen bevorzugt)

- § 11 TierSchG: <https://www.gesetze-im-internet.de/tierschg/__11.html>
- § 7 BArtSchV: <https://www.gesetze-im-internet.de/bartschv_2005/__7.html>
- DSGVO, insbesondere Art. 5, 6, 28, 32, 35: <https://eur-lex.europa.eu/eli/reg/2016/679/oj/deu>
- § 3a VwVfG (elektronische Kommunikation): <https://www.gesetze-im-internet.de/vwvfg/__3a.html>
- § 37 VwVfG (Form des Verwaltungsakts): <https://www.gesetze-im-internet.de/vwvfg/__37.html>
- BITV 2.0: <https://www.gesetze-im-internet.de/bitv_2_0/>
- BMAS zur EN 301 549 / BITV: <https://www.bmas.de/DE/Service/Gesetze-und-Gesetzesvorhaben/barrierefreie-informationstechnik-verordnung-2-0.html>
- BSI IT-Grundschutz (Einstieg): <https://www.bsi.bund.de/DE/Themen/Unternehmen-und-Organisationen/Standards-und-Zertifizierung/IT-Grundschutz/it-grundschutz_node.html>
- Landesdatenschutzbeauftragter Baden-Württemberg – Auftragsverarbeitung: <https://www.baden-wuerttemberg.datenschutz.de/auftragsverarbeitung-nach-ds-gvo/>
- E-Rechnung Bund / XRechnung (bei einschlägigen öffentlichen Auftraggebern): <https://e-rechnung-bund.de/faq>
- Praxisbeispiel aus dem Tierheimalltag (öffentliche Projektmeldung, keine Norm): <https://tierheim-flensburg.de/neue-tierheim-software-fuer-flensburg-gefoerdert-vom-digitalhub-sh/>

**Pflegehinweis:** Diese Quellen dienen der Verifikation einzelner Rechts- und Qualitätsanforderungen. Das Rechtskataster muss aktuell gehalten und je zuständiger Stelle ergänzt werden; die Software darf fehlende Fachentscheidungen nicht durch automatische Annahmen ersetzen.

## 26. Abschließende Produktempfehlung

**Die Web-App soll zunächst die zentrale, täglich genutzte Arbeitsoberfläche des Tierheims sein.** Ihre erste Bewährungsprobe ist nicht die Zahl digitalisierter Verfügungen, sondern ob eine Aufnahme, eine Schicht, eine Behandlung, eine Verlegung und eine Kostenübersicht sauberer und einfacher funktionieren als zuvor.

Auf dieser verlässlichen operativen Basis wird das dezentrale Pflegestellennetzwerk angebunden: mit nachvollziehbarer Eignung, klarer Verantwortlichkeit, tatsächlicher Kapazität und kontrollierter Übergabe. Anschließend erhalten Behörden schrittweise die jeweils **konkret benötigten, rechtlich zulässigen** Funktionen.

**Produktleitlinie:** *So einfach wie eine gute Tagesliste; so nachvollziehbar wie eine ordentlich geführte Akte; so sicher, dass Verantwortlichkeiten und Freigaben nicht verwechselt werden.*

---

**Dokumentenstatus:** Konzept zur fachlichen Abnahme; keine fertig abgestimmte Ausschreibung, kein rechtsverbindliches Behördensystem und keine Rechtsberatung.  
**Nächster sinnvoller Arbeitsschritt:** Mit dem Pilot-Tierheim die P0-Funktionen entlang der fünf End-to-End-Prozesse praktisch testen und daraus UI-Mockups, konkrete Datenfelder, Sprint-Backlog und vertraglich prüfbare Abnahmekriterien ableiten.
