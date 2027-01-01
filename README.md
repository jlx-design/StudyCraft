# StudyCraft

Learn. Master. Compete. A learning app for students in medicine, dentistry, nursing, midwifery, pharmacy, physiotherapy, medical laboratory science, computer science, engineering and more.

The source is in this repository. The app talks to Supabase for sign-in and data. Studify is the AI study helper inside the app (its code and database names still say `medme`).

## Work on it
- `npm install`
- `npm run dev` to run it locally
- `npm run typecheck` and `npm test`

## Publish
1. `npm run build:pages` rebuilds the `docs/` folder.
2. Commit and push `docs/` to `main`. GitHub Pages (Deploy from a branch, `main`, `/docs`) puts it live at https://jlx-design.github.io/StudyCraft/
