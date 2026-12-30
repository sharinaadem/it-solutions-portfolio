# Sharina Adem, IT solutions for business

My portfolio. Next.js 16 and TypeScript, exported as plain files.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # finished site in /out
```

The project pages in `/work` open only in the finished site. To try them, build, then run `npx serve out`.

## Change the content

| What | Where |
|---|---|
| Projects | `data/projects.ts`, pictures in `public/projects` |
| A project's own page | `public/work/<name>/index.html`, shared styles in `public/work/base.css` |
| Email, links, CV, skills, background | `data/site.ts` |
| Colours and spacing | top of `app/globals.css` |
| The 3D desk | `components/Desk.tsx`, scene in `lib/desk`, shapes and pictures in `public/desk` |

**Add a project:** save two pictures, `name-1280.webp` and `name-720.webp`, then copy one entry in `data/projects.ts`.

**Add a CV:** put the PDF in `public` and write its name in `cv` in `data/site.ts`.

## Put it online

1. In the repository, open **Settings > Pages** and set the source to **GitHub Actions**.
2. Push to `main`. The site builds and goes live by itself.
3. With a domain: add it under **Settings > Pages > Custom domain**, then run the workflow once more.

## The 3D desk

The page shows a still picture first, then loads the 3D (about 3 MB) and swaps it in. The still stays if the browser has no 3D, the visitor is saving data or on 2G, or the device is too slow. A dropped download picks up where it stopped. The monitor lists whatever is in `data/projects.ts`, up to six projects.

- Where she sits: `SEAT` at the top of `lib/desk/scene.js`. In the shapes file, `figure` is her and the chair, `room` is the desk.
- Add `?quality=full` or `?quality=light` to the address to see either version. Phones and slower computers get the light one by themselves.
- After moving anything, take new stills: `start-*` is the first frame, `front-*` faces the visitor. Each needs an `.avif` and a `.webp`.
- `load.js` fetches the files, `shapes.js` unpacks them in a worker. The shapes file is named after its contents, so give a changed file a new name.

Font, logo and 3D credits are in `CREDITS.md`.
