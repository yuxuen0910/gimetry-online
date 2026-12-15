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

### Contact form (`/api/contact`)

The contact page posts to `/api/contact`. Configure one delivery method in Vercel env:

1. **Web3Forms (recommended, free)** — create an access key at [web3forms.com](https://web3forms.com) for `yuxuen1993@gmail.com`, then set `WEB3FORMS_ACCESS_KEY`
2. **Resend** — set `RESEND_API_KEY` (optional `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`)

## Layout

- `site/` — static pages, assets, and media
- `server.mjs` — local static server (clean URLs + image helper + contact API)
- `api/image.mjs` — Vercel image handler for `/_next/image`
- `api/contact.mjs` — contact form submission handler
- `vercel.json` — Vercel config
