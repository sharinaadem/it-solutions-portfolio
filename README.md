# Sharina Adem, IT solutions for business

My portfolio. Next.js 16 and TypeScript, exported as plain files.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # finished site in /out
```

## Change the content

| What | Where |
|---|---|
| Projects | `data/projects.ts`, pictures in `public/projects` |
| Email, links, CV, skills, background | `data/site.ts` |
| Colours and spacing | top of `app/globals.css` |

**Add a project:** save two pictures, `name-1280.webp` and `name-720.webp`, then copy one entry in `data/projects.ts`.

**Add a CV:** put the PDF in `public` and write its name in `cv` in `data/site.ts`.

## Put it online

1. In the repository, open **Settings > Pages** and set the source to **GitHub Actions**.
2. Push to `main`. The site builds and goes live by itself.
3. With a domain: add it under **Settings > Pages > Custom domain**, then run the workflow once more.

Font and logo credits are in `CREDITS.md`.
