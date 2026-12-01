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
- `src/views/` – skærme: Udsæt, Bekymringstid, CAS, Indstillinger
