# Karriere-Coach – Next.js (App Router) Demo (Netlify-ready)

## Lokal starten
```bash
npm i
npm run dev
```

## Deploy auf Netlify
- Neues Site aus Git erstellen und Repo wählen.
- Build command: `npm run build`
- Publish directory: leer lassen (Next.js App Router wird automatisch erkannt)
- Optional: `.node-version` auf `20` committen oder Env `NODE_VERSION=20` setzen.

## Inhalt
- `app/page.tsx` enthält das gesamte Dashboard (kein Import nötig, um Pfadprobleme zu vermeiden)
- `app/layout.tsx` + `app/globals.css` (Tailwind)
