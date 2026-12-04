# ChargeSecured CRM (ccidentify.com)

One Cloudflare Worker that serves the CRM web app (including its installable iPhone/home-screen app) and its API, backed by a Cloudflare D1 database.

## What's in here
- `src/index.js`: the whole Worker (server, web app, Slack, Google, Zoom, DocuSign, exports, reports).
- `wrangler.toml`: the Worker name, database binding and the scheduled jobs.

## First-time setup
1. Install Node.js 18+ and run `npm install`.
2. `npx wrangler login`
3. Add the secrets listed at the bottom of `wrangler.toml` with `npx wrangler secret put NAME`, or in the Cloudflare dashboard under Settings → Variables and Secrets.
4. `npm run deploy`

## Deploying changes
Edit `src/index.js`, commit, and run `npm run deploy`. Or use **Cloudflare → Workers & Pages → ccidentify-crm → Edit code** and paste the file.

## Important
- **Never commit secrets.** No passwords, API keys, or private keys belong in this repository. `.gitignore` blocks `*.pem` and `.env` files as a safety net.
- The database is shared by the live team. The code creates or updates tables automatically on first use; it never deletes data.
- Rotate any credential that has been pasted into chat or email.
