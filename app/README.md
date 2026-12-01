# MCT-app (PWA)

Vite + React + TypeScript, installerbar som PWA. Alle data ligger lokalt i IndexedDB.

```bash
npm install
npm run dev       # udviklingsserver
npm run build     # produktion (dist/ inkl. service worker)
npm run preview   # test produktionsbuild lokalt
```

## Struktur
- `src/lib/db.ts` – IndexedDB (bekymringer, CAS-registreringer, indstillinger), eksport/import af JSON
- `src/lib/time.ts` – dato-/tidshjælpere (dansk format)
- `src/lib/audio.ts` – baggrundslyde og klokke genereret med Web Audio (ingen lydfiler)
- `src/lib/speech.ts` – oplæsning med enhedens egen danske stemme
- `src/lib/exercises.ts` – øvelsesforløb (ATT, distanceret opmærksomhed); egne tekster – vis dem gerne til terapeuten
- `src/lib/pin.ts` – pinkode (PBKDF2-hash, forsinkelse efter forkerte forsøg)
- `src/lib/stats.ts` – samler data pr. dag/uge til Udvikling
- `src/components/` – egne SVG-grafer (linje, søjle) uden eksterne biblioteker
- `src/views/` – skærme: Udsæt, Bekymringstid, CAS, Øvelser, Udvikling, Indstillinger (tandhjul øverst)
