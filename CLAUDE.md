# MCT-app — projektbrief til Claude Code

## Hvad vi bygger
En privat webapp (PWA) til én bruger, som støtter et forløb i **metakognitiv terapi (MCT)**.
Appen er et supplement til en terapeut, ikke en erstatning. Al tekst i UI'et er på **dansk**.

## Kernefunktioner (v1)
1. **Bekymringsudsættelse** – hurtig notering af en bekymring/grubleri ("gem til senere") og en fast daglig "bekymringstid", hvor de gemte noter gennemgås.
2. **CAS-registrering** – daglig registrering af tid brugt på bekymring/grubleri, trusselsmonitorering og uhensigtsmæssig mestring (skala 0–100 + valgfri note).
3. **Øvelser** – timer/afspiller til opmærksomhedstræning (ATT) og "detached mindfulness". Brug egne/egne-indtalte lydfiler; kopier IKKE Adrian Wells' ATT-protokol ordret.
4. **Udvikling** – simpel graf over CAS-scorer og antal udsatte bekymringer over tid.

## Principper (lånt fra FreeCBT)
- Ingen reklamer, ingen tracking, ingen analytics.
- Data gemmes **lokalt** på enheden (IndexedDB/localStorage). Ingen server, medmindre det besluttes eksplicit og vises tydeligt i appen.
- Mulighed for eksport/backup (JSON) og valgfri pinkode-lås.
- Roligt, enkelt UI – ingen gamification, der presser brugeren.

## Teknik (forslag)
- Vite + React + TypeScript, installerbar som PWA (mobil først).
- Koden skal ligge i `app/`.

## Reference-kode
`reference/` indeholder kopier af to open source CBT-apps (React Native/Expo, GPL-3.0) til inspiration:
- `reference/freecbt` – aktiv videreførelse af Quirk (se `expo54/` og `www/`).
- `reference/quirk` – originalen, uvedligeholdt; kan ikke installeres længere, kun læses.

Genbruges kode direkte herfra, er appen omfattet af GPL-3.0. Byg hellere egne komponenter og brug referencerne til struktur og flow.
