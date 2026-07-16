# PORTAL-Admin

Administrative web portal for the JP AMOTA Medical Waste Management platform.

## Stack

- Next.js App Router
- React
- TypeScript

## Responsibilities

- Admin authentication and dashboard
- Facilities, staff, drivers, routes, collections, manifests, invoices, receipts, and reports
- Branding, templates, settings, and document workflows

## Environment

Create a local `.env` file from `.env.example`.

```env
NEXT_PUBLIC_API_URL="http://127.0.0.1:4000"
API_BASE_URL="http://127.0.0.1:4000"
```

## Install

```bash
npm install
```

## Development

```bash
npm run dev
```

Admin portal default local port: `3003`

## Production

```bash
npm run build
npm run start
```

## Testing

```bash
npm run test:e2e
```

## Release Notes

- Keep `.env`, `.next`, `node_modules`, and Playwright output out of Git.
- The portal proxies backend requests through `/api/backend`.
- For production, point `API_BASE_URL` and `NEXT_PUBLIC_API_URL` to the deployed backend.
