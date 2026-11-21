# Integrierter Arbeitsplatz · 19. November 2026

## Grundlage

Die Neustrukturierung folgt insbesondere `Plan/03_Web_App_Produkt_und_Funktionsanforderungen.md` und den Organisations- und Dokumentationsgrundlagen in `Plan/01_Rechts_und_Dokumentationsgrundlagen.md` und `Plan/02_Rechtliche_Organisationsmodelle_und_Tierheim_Pilot.md`. Der kombinierte Plan ist eine Anforderungsquelle, kein Nachweis einer bereits implementierten Funktion oder rechtlichen Freigabe.

## Umgesetzt

Sechs primäre Bereiche: Heute, Tiere & Fälle, Pflege & Medizin, Plätze & Stationen, Kontakte & Organisation sowie Verwaltung & Berichte. Behörden erhalten statt des letzten Punkts ihren Vorgangsbereich; Konto und rollenabhängige Administration bleiben sekundär erreichbar.

Jeder Hauptbereich besitzt einen eigenen Aufbau: Heute als Tagesübersicht mit Agenda und Hinweisen, Tiere & Fälle als Aktenansicht mit seitlichem Bestand, Pflege & Medizin als Versorgungsplatz mit horizontaler Tierauswahl, Plätze & Stationen als Belegungsplan, Kontakte als Verzeichnis mit Arbeitsliste und Verwaltung & Berichte als Dokumentenstelle mit direkter Tierwahl. Pflegeeingabe, tierbezogene Aufgaben, Verlauf, Anlagenzuordnung und Aktenhinweise sind zusammen sichtbar. Stammdaten, Dokumentformulare, Vermittlung und Behördenvorgang werden im gleichen Kontext geöffnet. Aufnahme und Bearbeitung sind direkt eingebettet. Im Pflegebereich und auf kleinen Bildschirmen wird die Tierauswahl horizontal scrollbar; die Akte bleibt auf derselben Seite.

| Plan-Thema | Nutzbare Umsetzung |
| --- | --- |
| Tieraufnahme und Akte | Pflichtangaben, Artenschutzstatus, Herkunft, Quarantäne, Fotos; bestehende Datenspeicherung wird verwendet |
| Pflege und Medizin | Unveränderbare Pflegeeinträge mit Begründung und Messwertprüfung; Verlauf nach Speichern aktualisiert; vollständiger Verlauf exportierbar |
| Aufgaben und Wiedervorlagen | Tier vorbelegt, Fälligkeit, Kategorie, Priorität; offen/überfällig/erledigt filtern; erledigen und wieder öffnen |
| Unterbringung | Freie Plätze direkt zuordnen; Anlagen anlegen, bearbeiten, sperren, umsetzen und zur Reinigung freigeben |
| Dokumente | Register mit 87 Vorlagen, automatisch übernommenen Tier-/Fall-/Betriebsdaten, versioniertem Archiv und gesetzlichen Registerauszügen; die sechs Spezialformulare (Aufnahme, Fundtier, Sicherstellung, Adoption, CITES, Behördenbericht) behalten ihre Pflichtfeldprüfung |
| Zusammenarbeit | Einrichtungen und Pflegestellen zusammen mit betrieblichen Aufgaben; vorhandene Vermittlungsbekundungen und externe Pflege erhalten |
| Behörden | Vorhandene interne Aufnahme-Anfragen, Rückmeldungen und Triage; Berichtspaket mit ausdrücklich nicht versandtem Status |
| Eingabeschutz | Tierwechsel, Navigation und Schließen warnen vor ungespeicherten Angaben; laufendes Speichern blockiert den Wechsel |

## Bewusst offene Backend-Anforderungen

- Revisionsfeste Freigaben, Eingangsnachweise und Rollenrechte auf einzelne Unterlagen. Das Archiv speichert Versionen; eine amtliche Freigabe oder ein Eingang wird dadurch nicht bestätigt.
- Externe Behördenschnittstelle: tatsächlicher Transport, Empfängeridentität, Empfangsbestätigung und Fehlerbehandlung. Ein Download ersetzt diese Funktionen nicht.
- Vollständige Trennung von Eigentum, Obhut, Verfügungsbefugnis und mehreren Organisationen. Gemeinsame Fallakten mit mehreren individuellen Tieren sind nun angelegt; weitergehende Gruppen-/Bestandsverwaltung bleibt offen.
- Strukturierte Behandlungspläne, Medikamentenbestand, tierärztliche Anordnungen und wiederkehrende Aufgaben. Medizinische Freitexteinträge sind kein solches Modul.
- Kosten-/Abrechnungsvorgänge und vollständige organisationsweite Berichte.
- Fachliche Transferfreigaben mit Qualifikation, Stationsprüfung und expliziter Zustimmung. Die vorhandenen Vermittlungs-/Zuweisungsfunktionen wurden erhalten; ihr Datenmodell bildet noch nicht alle Planbedingungen ab.

Vorhandene Labor- und Transportfunktionen bleiben über die Spezialverwaltung erreichbar. Die Oberfläche erfindet weder Befunde noch Dosierungen oder automatische Quarantänefreigaben. Diese Fassung ist eine Umsetzung des Arbeitsplatzes auf dem vorhandenen Backend, keine vollständige Umsetzung aller Plan-Dokumente.

## Prüfung

TypeScript, Unit-Tests, Produktionsbuild, Datenbank-Replay und Browserabläufe mit synthetischen Daten. Browserabdeckung umfasst Pflege speichern, Unterbringung, Dokumentexport, Vermittlung, Eingabeschutz, eingebettete Bearbeitung sowie Desktop/Tablet/Mobil. Die SQL-Smoke-Dateien sind für die echte Datenbank vorbereitet; für automatisierte Tests läuft die Live-Dokumentprüfung transaktionsgesichert gegen die lokale Replay-Datenbank. Keine echte Behörde und kein echtes Nutzerkonto wurden angesprochen.

Abschluss: 46 Unit-Tests, Typecheck, Datenbankprüfungen und alle 63 Browserprüfungen erfolgreich. Produktionsbuild erfolgreich; Lint meldet nur die fünf bestehenden Fast-Refresh-Warnungen der UI-Basiskomponenten. Die unabhängige Designprüfung bestätigte die unterschiedlichen Bereichsaufbauten; ihre verpflichtenden Korrekturen wurden abschließend als erledigt bewertet. Die mobile Pflegeeingabe benötigt wegen der sichtbaren Tierinformationen weiterhin Scrollen.

## Gemeinsame Fallakte und Herkunftsdatenblatt · Nachtrag

Migration `00042_case_files.sql` ergänzt gemeinsame Fallakten und n:m-Zuordnungen zu einzelnen Tierakten. Die Zuordnung ist auf eigene Tiere beschränkt; sie verändert Eigentum oder Verwahrstatus nicht. Die Erfassung speichert Fallnummer, Anlass, Behörde, Aktenzeichen, Ort, Datum und gemeinsame Herkunft mit den ausgewählten Tieren in einer Datenbanktransaktion. Die neue Oberfläche unter Tiere & Fälle zeigt die Verknüpfungen und erlaubt spätere Zuordnung. Die Migration muss in der angebundenen Datenbank ausgeführt werden, bevor diese Oberfläche produktiv speichert.

Die Dokumentenstelle bietet zusätzlich ein Herkunftsdatenblatt als PDF/JSON-Entwurf. Tiername, wissenschaftlicher Name, gespeicherter CITES-Status, Aufnahmeart und bekannte Herkunft werden übernommen. Vorhalter, Belegreferenz, Datum und Kennzeichen können ergänzt werden. Das Dokument markiert fehlende Angaben und bestätigt keine Prüfung der Belege. Es ist kein amtlicher Herkunftsnachweis.

## Dokumentenregister, Archiv und Register · Nachtrag

Das Dokumentenregister führt 87 Vorlagen aus den Gruppen Betrieb, Tier, Behörde, Artenschutz, Abgabe und Nachweis. Jede Vorlage zeigt Rechtsgrundlage, Pflichtstatus (P/B/E), Aufbewahrung und automatisch übernommene Tier-, Arten-, Aufnahme- und Falldaten. Tier- und Fallbezug werden aus der gewählten Akte abgeleitet; gemeinsame Fallakten erzeugen mehrseitige Dokumente mit allen zugeordneten Tieren, ohne deren Einzelakten zu verändern. Die Betriebsakte ist zusätzlich ohne Tierauswahl erreichbar.

Das Archiv (`00043_document_archive.sql`) speichert jede Vorlage als versionierten Entwurf mit Root-Verknüpfung, Status und Referenzen. Versionen lassen sich laden und als neue Version fortschreiben. Exporte bleiben als Entwurf gekennzeichnet; gespeicherte Versionen und Downloads sind keine amtlichen Nachweise oder Eingangsbestätigungen. Die Datenbankmigration muss in der angebundenen Datenbank ausgeführt werden.

Die gesetzlichen Register für Artenschutzbuch, Landtierbestand und Abgänge werden aus dem sichtbaren, eigenen Tierbestand erzeugt. Sie sind ausdrücklich als nicht amtliche Auszüge markiert und ersetzen keine behördlich anerkannte Buchführung. Weitere Sonderfälle und die automatische Behördenübermittlung bleiben offen.

Browserprüfungen: gemeinsame Fallakte mit zwei Tieren, Herkunftsdatenblatt, Archivversionierung mit Versionswechsel, Registerexport sowie mehrseitiges Fallaktendokument erfolgreich. Datenbankprüfungen decken Eigentümerisolierung, Versionskette und die Ablehnung nicht zugänglicher Referenzen ab.

## Live-Migrationen 00042/00043 · Nachtrag

Die ursprünglich als `00041_case_files.sql` und `00042_document_archive.sql` angelegten Dateien wurden zu `00042_case_files.sql` und `00043_document_archive.sql` umbenannt, weil `00041` bereits durch die Behörden-Anfragen reserviert ist. Die Fallakten-Migration ist jetzt wiederholbar: vorhandene Policies werden vor dem Neuanlegen entfernt. Nach einem früheren Teilversuch reicht es, `00042_case_files.sql` und danach `00043_document_archive.sql` vollständig auszuführen; `00001` darf auf einer Datenbank mit Bestand weiterhin nicht erneut laufen.

Die Fallakten-Migration enthält jetzt auch die expliziten Tabellen-Grants für `authenticated`. Ohne diese scheitert `create_case_file` trotz korrekter RLS-Policies mit `permission denied for table case_files`, weil Tabellenrechte und Policies in PostgreSQL getrennt sind. Für bereits migrierte Datenbanken ergänzt `00044_case_file_grants.sql` diese Rechte, ohne Tabellen oder Daten neu anzulegen.

Prüfung in der echten Datenbank: `external-supabase/smoke-test.sql` prüft Tabellen, Spalten, RLS, Policies, Grants und Constraints der Migrationen 00042/00043. `external-supabase/smoke-test-live-documents.sql` legt innerhalb einer Transaktion eine gemeinsame Fallakte und zwei Dokumentversionen an, prüft die Versionskette und die Isolation gegenüber einem anderen Konto und macht anschließend alles rückgängig. Es hinterlässt keine Testdaten.

Die fachliche und rechtliche Prüfung der 87 Vorlagen bleibt eine menschliche Aufgabe der zuständigen Einrichtung beziehungsweise Behörde. Die Anwendung prüft nur technische Pflichtfelder; sie bestätigt keine Rechtsgrundlage, keine Aufbewahrungsfrist und keinen amtlichen Status. Eine automatische Behördenübermittlung ist nicht implementiert; dafür fehlen ein verbindlicher Kanal, Empfängerauthentifizierung, Eingangsbestätigung und ein Audit-Nachweis.

## Seitenleiste und interne Nachrichten · Nachtrag

Die wiederholte Kennzahlenzeile über dem Arbeitsbereich ist entfernt. Die Desktop-Seitenleiste zeigt stattdessen unten ein kompaktes Meldungsbrett: offene Behördenanfragen (Pflegestellen), ungelesene Nachrichten, offene und überfällige Aufgaben, Termine der nächsten sieben Tage sowie einen Monatskalender mit Aufgabenmarkierungen. Die Werte werden aus den vorhandenen, eigentümergebundenen Aufgaben und Aufnahme-Anfragen abgeleitet; das Brett lädt nach Navigation, erledigten Aufgaben und gelesenen Nachrichten neu.

Migration `00045_messages.sql` ergänzt den internen Nachrichtenaustausch. Teilnehmende sehen nur eigene Sende- und Empfangsnachrichten. Freigegebene Pflegestellen können einander schreiben und auf eine eingegangene Behörden- oder Adminnachricht antworten; Behörden und Administration können freigegebene Pflegestellen anschreiben. Ein offenes Rundschreiben an beliebige Konten ist nicht möglich. Es gibt keinen externen Versand, keine E-Mail-Benachrichtigung und keine behördliche Zustellung: Nachrichten bleiben innerhalb der Anwendung.

Die Migration enthält explizite Tabellen- und Funktionsrechte, ist wiederholbar und muss vor der Nutzung in der angebundenen Datenbank ausgeführt werden. `smoke-test.sql` prüft Tabelle, Policies, Spalten und Rechte; der lokale Datenbank-Replay prüft zusätzlich Sendegrenzen, Lesezugriff, Lesebestätigung und Kontaktlisten. Browserprüfungen decken das Meldungsbrett, das Entfernen der Kennzahlenzeile sowie Lesen und Antworten auf eine Nachricht ab.
