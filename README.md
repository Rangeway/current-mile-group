# Current Mile network site (cm.rangeway.co)

The Rangeway preview site rebranded as Current Mile, on the `cm-network` branch of
this repository. `main` is still the Current Mile Group site at currentmile.com and
is untouched by this branch.

- Wordmark: Path Dot direction (December 2026). The C of Current is the open C with
  the amber dot; outlines are Raleway SemiBold. Source files in `public/images/brand/`.
- Formats: Grove (host sites), Pavilion (automated, unstaffed), Reserve (staffed).
  Overlook still keys them as `trailhead`, `waystation` and `basecamp`; the page slugs
  come from `FORMAT_SLUG` in `src/lib/live-sites.ts`.
- Legal entity and copyright: Current Mile Group. Email addresses use currentmile.com; social links still point to the Rangeway accounts.
- The site stays noindexed (`site.config.mjs`, `public/robots.txt`).

## Local development

```bash
npm install
npm run dev
npm run build
npm test
```

## Deploy

Pushing `cm-network` builds Astro and force-pushes `dist/` to the `deploy-cm` branch.
The VPS polls that branch and rsyncs it into `/var/www/cm-rangeway`, served by Nginx at
https://cm.rangeway.co. Do not edit `deploy-cm` directly.
