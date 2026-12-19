---
title: Wardflow und automatische Dokumententwürfe
tags:
  - exoguard
  - wardflow
  - dokumentation
---

# Wardflow und automatische Dokumententwürfe

Der Wardflow hält relevante Änderungen an einer Tierakte als Ereignisse fest. Jedes Ereignis erzeugt einen Verlaufsbericht; je nach Art der Änderung kommen weitere Dokumententwürfe hinzu. Die Entwürfe übernehmen die Daten, die **zum Zeitpunkt der Änderung** in der Tierakte standen.

> [!important] Bedeutung von „Besitzerwechsel“
> `owner_id` bezeichnet in ExoGuard die aktuell zuständige Person oder Stelle. Ein Wechsel dieses Feldes wird als Wechsel der Zuständigkeit beziehungsweise Obhut dokumentiert. Er belegt keinen rechtlichen Eigentumswechsel.

## Ablauf

```mermaid
flowchart LR
    A[Änderung an einer Tierakte] --> B{Datenbank-Trigger}
    B --> C[Ward-Ereignis speichern]
    C --> D[Vorlage nach Ereignis auswählen]
    D --> E[Entwurf mit Datenschnappschuss archivieren]
    E --> F[Tierakte: Ward-Verlauf]
    E --> G[Dokumente: Ward-Verlauf]
    G --> H[PDF und Datenpaket auf Klick erzeugen]
```

Die Schritte vom Speichern der Tierakte bis zum Archivieren der Entwürfe laufen in **einer Datenbanktransaktion**. Scheitert ein Schritt, wird die Änderung an der Tierakte zurückgenommen. Ein gewöhnliches Bearbeiten von Feldern ohne passenden Auslöser, etwa der Vorgeschichte, erzeugt kein neues Ward-Ereignis.

## Auslöser und Unterlagen

| Auslöser an der Tierakte | Ward-Ereignis | Zusätzliche Entwürfe |
|---|---|---|
| Tierakte angelegt | `created` | Aufnahme; Herkunft, wenn Herkunft angegeben ist |
| Herkunft oder Aufnahmegrund geändert | `origin_changed` | Herkunft, wenn Herkunft angegeben ist |
| Zuständige Person oder Stelle geändert | `responsibility_changed` | Abgabe für die bisherige Stelle; Aufnahme für die neue Stelle |
| Zugeordnete Einrichtung geändert | `station_changed` | Keine zusätzliche Vorlage |
| Behördlicher Verwahrstatus geändert | `custody_changed` | Eigentums- und Verwahrstatusblatt |
| Quarantänestatus geändert | `quarantine_changed` | Quarantäne- und Beobachtungsblatt |
| Tierstatus geändert | `status_changed` | Abgabeentwurf, falls der neue Status `placed` ist |

**Jede Tabellenzeile erzeugt außerdem einen Ward-Verlaufsbericht.** Ändern sich mehrere dieser Merkmale mit einem Speichervorgang, werden mehrere Ereignisse und die jeweiligen Entwürfe erzeugt. Eine bloße Statusänderung auf `withdrawn` erzeugt deshalb einen Verlaufsbericht, aber keinen Abgabeentwurf.

Fehlende Angaben bleiben offen. Beispielsweise enthält ein automatisch erzeugter Abgabeentwurf bei `placed` noch keinen Empfänger und keine rechtliche Freigabe. Der Entwurf darf erst nach fachlicher Prüfung ergänzt und weitergegeben werden.

## Beispiel: Wechsel der zuständigen Stelle

```mermaid
sequenceDiagram
    actor Person as Auslösende Person
    participant Ward as Tierakte
    participant DB as Wardflow
    participant Alt as Archiv der bisherigen Stelle
    participant Neu as Archiv der neuen Stelle
    Person->>Ward: Zuständigkeit ändern
    Ward->>DB: owner_id geändert
    DB->>DB: Ereignis und damalige Angaben speichern
    DB->>Alt: Verlaufsbericht und Abgabeentwurf
    DB->>Neu: Verlaufsbericht und Aufnahmeentwurf
    DB-->>Person: Änderung abgeschlossen
```

Der Verlaufsbericht nennt die bisherige und die neue zuständige Stelle, die erfassende Person, die bekannte Herkunft und den bekannten Zeitpunkt der Anlage. Die bisherige Stelle behält Zugriff auf ihre Archivkopien, auch wenn sie den Ward nicht mehr betreut. Die neue Stelle kann die früheren Ward-Ereignisse einsehen.

## Gespeicherte Daten und Sichtbarkeit

- `ward_listings` ist die Tierakte und der Auslöser für neue Ereignisse.
- `ward_flow_events` speichert Ereignisart, Zeitpunkt, erfassende Person, bisherige und neue zuständige Stelle sowie die Ereignisdetails.
- `document_archive` speichert die erzeugten Entwürfe als versionierte Archivstände. Die JSON-Daten enthalten einen Schnappschuss der Tierangaben und die `workflowEventId` zur Zuordnung zum Ereignis.
- Die Tierakte zeigt den **Ward-Verlauf**. Unter **Dokumente → Ward-Verlauf** stehen die automatisch vorbereiteten Unterlagen. Der Download erzeugt aus dem archivierten Stand ein PDF mit Datenpaket; er erzeugt kein neues Ereignis.

Ward-Ereignisse können die erfassende Person, die bisherige und die neue zuständige Stelle, die aktuell zuständige Stelle sowie Administratoren lesen. Archivdokumente sind dem jeweiligen Archivkonto zugeordnet. Eine dritte Person, die den Vorgang auslöst, erhält bei abweichender Zuständigkeit eine Kopie des Verlaufsberichts.

## Bereits vorhandene Tiere

Für Tierakten, die **vor Aktivierung des Wardflows** existieren, legt die Migration einmalig ein Ereignis `baseline` und einen Verlaufsbericht an. Sie kennzeichnet frühere Vorgänge und die anlegende Person als **nicht dokumentiert**. Historische Besitzerwechsel oder Übergaben werden nicht rückwirkend erfunden.

## Grenzen des aktuellen Stands

- Die Automatik reagiert auf Änderungen an `ward_listings`. Pflegeeinträge und Transportprotokolle lösen noch keine eigenen Workflowdokumente aus.
- Die archivierten Unterlagen sind Entwürfe. Prüfung, Freigabe, Unterschrift und Versand erfolgen nicht automatisch.
- Die PDF-Datei wird beim Download erzeugt. Der archivierte Entwurf liegt bereits nach dem auslösenden Ereignis vor.
- Ein Status `placed` allein enthält noch keine Angaben zur empfangenden Person; diese müssen ergänzt werden.
- Die Ansicht der Tierakte lädt derzeit die jüngsten 100 Ward-Ereignisse. Ältere Ereignisse bleiben in der Datenbank gespeichert.
- Damit die Funktion in einer laufenden Umgebung arbeitet, muss die Datenbankmigration `00052_ward_flow_documents.sql` eingespielt sein.

## Technische Stellen

- Datenbank-Trigger, Ereignisse und Entwürfe: [`external-supabase/migrations/00052_ward_flow_documents.sql`](../external-supabase/migrations/00052_ward_flow_documents.sql)
- Vorlagen: [`src/lib/documents/template-data.ts`](../src/lib/documents/template-data.ts)
- Verlauf in der Tierakte: [`src/components/workspace/WardFlowHistory.tsx`](../src/components/workspace/WardFlowHistory.tsx)
- Dokumentenansicht: [`src/components/workspace/WardFlowArchive.tsx`](../src/components/workspace/WardFlowArchive.tsx)
- Datenbankprüfung: [`scripts/test-database.mjs`](../scripts/test-database.mjs)
