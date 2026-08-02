# Matheus Peulen — Portfolio Site

A static site built with [Astro](https://astro.build). No database, no CMS
runtime dependency — every page is plain HTML/CSS generated at build time,
which is what makes hosting free and updates low-maintenance.

## How the site is organized

```
src/
  content/work/*.md      ← one file per project. Add/edit projects here.
  content.config.ts      ← the schema those files must follow
  layouts/Layout.astro   ← shared page shell (nav, footer, SEO tags)
  pages/index.astro      ← homepage (hero + work grid)
  pages/work/[slug].astro ← project page template (auto-generates one page per file in content/work)
  styles/global.css      ← all design tokens (colors, type, spacing) live at the top of this file
public/
  images/work/<slug>/    ← put each project's images in a folder matching its slug
  images/hero-portrait.svg ← swap this for a real photo
```

## Adding or editing a project

1. Copy an existing file in `src/content/work/` (e.g. `colorado-avalanche.md`)
   to a new file, named whatever you want the URL slug to be
   (`src/content/work/my-new-client.md` → lives at `/work/my-new-client/`).
2. Edit the frontmatter at the top:
   ```yaml
   title: "Client Name"
   role: "What you did"
   year: "2026"
   summary: "One sentence, shows on the homepage card."
   cover: "/images/work/my-new-client/cover.jpg"
   gallery: ["/images/work/my-new-client/1.jpg", "/images/work/my-new-client/2.jpg"]
   order: 7
   ```
   `order` controls sort position everywhere (homepage grid + prev/next on
   project pages) — lower numbers show first. It doesn't need to be
   sequential; leave gaps if you want room to insert things later.
3. Write the project copy below the `---` as plain paragraphs.
4. Drop the actual image files in `public/images/work/my-new-client/` using
   the same filenames you referenced above.
5. To remove a project without deleting it, add `hidden: true` to its
   frontmatter — the page stays live at its URL but drops off the homepage.

**On images:** this template uses plain `<img>` tags, not Astro's image
pipeline, so nothing gets automatically compressed or resized. Export web-
ready files yourself before dropping them in — roughly 1600px on the long
edge, compressed JPG or WebP, is a good default for full-width cover shots.
Keeping source files reasonably sized keeps the site fast and keeps you
under Netlify's free-tier bandwidth without thinking about it.

## Local development

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # outputs static site to dist/
npm run preview   # serve the production build locally
```

## Deploying (GitHub → Netlify, one-time setup)

1. **Push to GitHub.** From this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial site"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
2. **Connect Netlify.** In the Netlify dashboard: *Add new site → Import an
   existing project → GitHub* → pick this repo. Build settings are already
   defined in `netlify.toml` (build command `npm run build`, publish dir
   `dist`), so Netlify should detect them automatically — just confirm and
   deploy.
3. **Point the domain from Namecheap.** In Netlify: *Site settings → Domain
   management → Add a domain* → enter the domain you own. Netlify will show
   you either nameservers to set at Namecheap, or a couple of DNS records
   (an A record + a CNAME for `www`) to add in Namecheap's DNS panel instead
   — either works, the record option is simpler if you don't want to move
   the whole domain's DNS to Netlify. Propagation is usually under an hour.
   Netlify issues a free HTTPS certificate automatically once DNS resolves.
4. **Every future update** is just: edit files → `git push` → Netlify
   rebuilds and deploys automatically, usually in under a minute. No
   redeploy step to remember, no server to maintain.

## Updating fonts, colors, or layout

Everything design-related is driven by CSS custom properties at the top of
`src/styles/global.css` (`:root { ... }`) — change `--ink`, `--paper`,
`--gold`, etc. there and it updates everywhere. Fonts are loaded from
Google Fonts in `src/layouts/Layout.astro`; swap the `<link>` there and the
`--font-*` variables in `global.css` together if you change typefaces.
