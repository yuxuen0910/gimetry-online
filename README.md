# Gimetry Studio

Personal portfolio site for [gimetry.online](https://gimetry.online) — an independent digital design and development studio based in Malaysia.

## Local run

```bash
node server.mjs        # default port 4173
node server.mjs 8080   # custom port
```

Open http://localhost:4173

## Deploy

Root `vercel.json` serves the static site from `site/` and rewrites `/_next/image` to `api/image.mjs`.

Push to `main` to deploy on Vercel. Framework preset: **Other** (no build step).

### Contact form

The contact page submits directly to [Web3Forms](https://web3forms.com) from the browser (Access Key is public by design). Optional server fallback remains at `/api/contact` if `RESEND_API_KEY` or `WEB3FORMS_ACCESS_KEY` is set in Vercel.

## Layout

- `site/` — static pages, assets, and media
- `server.mjs` — local static server (clean URLs + image helper + contact API)
- `api/image.mjs` — Vercel image handler for `/_next/image`
- `api/contact.mjs` — contact form submission handler
- `vercel.json` — Vercel config
