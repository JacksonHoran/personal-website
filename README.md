# Jackson Horan's website

My interactive résumé, live at **<https://www.jacksonhoran.dev>**.

A cyclist rides west round a small 3D planet, from Boston to Chicago, and stops at each part of my story. The same facts are on a plain page at [`/resume`](https://www.jacksonhoran.dev/resume) for people in a hurry, and as a PDF.

[![The ride, stopped at Loyola University Chicago](docs/images/ride.jpg)](https://www.jacksonhoran.dev)

## What it does

- **The ride.** Swipe, scroll, use the arrow keys, pick a stop on the timeline, or let him ride by himself. The whole planet can be turned in every direction.
- **Day and night.** The site follows the visitor's device, and a button switches it. At night the windows, street lamps and Fenway's floodlights come on.
- **A résumé that always works.** It is rendered on the server and reads without JavaScript or 3D. The PDF is made from the same words.
- **A private editor.** I can change every word on the site from the browser, watch the real site change as I type, and publish without touching code.

![The editor, with the fields on the left and the live site on the right](docs/images/editor.jpg)

## How it is built

Next.js, React and TypeScript, with Three.js for the ride, Zod for the content schema and Auth.js for sign-in. It runs on Vercel.

There is no database. Every word lives in `content/site.json`, and publishing from the editor is a commit to this repository, so Git keeps the history and any version can be restored.

The code is public, and the editor is not. Its lock does not depend on anybody not knowing how it works:

- Every editor page and endpoint checks on the server that the visitor is signed in with one GitHub account, matched by its number.
- The keys exist only on the server, as environment variables. `.env.example` lists them, without values.
- A save has to come from the site itself and match the content schema. It can only change `content/site.json` and the uploads folder.
- If a setting is missing, the editor stays shut. Tests check this, and that strangers are turned away everywhere.

## Run it

You need [Node.js](https://nodejs.org) 20.9 or newer. No settings or accounts are needed on your own computer.

```bash
npm install
npm run dev
```

The site is then at <http://localhost:3000> and the editor at <http://localhost:3000/edit>.

## Find your way around the code

| Command             | What it does                                                                       |
| ------------------- | ---------------------------------------------------------------------------------- |
| `npm run typecheck` | Checks the types                                                                   |
| `npm run lint`      | Checks the code style. `npm run format` fixes the formatting                       |
| `npm test`          | Runs the quick tests                                                               |
| `npm run build`     | Builds the live version                                                            |
| `npm run e2e`       | Runs the browser tests against that build. Run `npx playwright install` once first |

The browser tests use a stand-in for GitHub on your own computer. They never touch the real one.

- `content/site.json` holds every word. `src/content/schema.ts` says what it may contain.
- `src/site/CopyEmail.tsx` is every email button, and the message it shows.
- `src/site/theme.ts` switches between day and night. The page colors are at the top of `src/app/globals.css`. In the scene, `uNight` goes from 0 to 1, and `lit()` gives a part a color that shines at night.
- `src/site/use-hands.ts` is swiping, dragging and scrolling. `docs/scrolling.md` explains how it should feel and why.
- `src/scene/beyond` holds the sides of the planet that the road never reaches. Behind it are records, golf, cycling, cooking and a camper van, one for each interest on the résumé. In the ocean are islands to travel to. They are drawn only from space, and they do not change when you edit the interests.
- `src/scene` is the 3D ride. `src/site` is everything around it. `src/app` is the pages.
- The planet is built in the browser, so how soon it shows depends on the download and on the work. `src/site/PreloadRide.tsx` starts the download early. `Ride.create` in `src/scene/ride.ts` shows the bare land first, and the landmarks grow on it as they are built. `src/scene/kit.ts` and `src/scene/land.ts` do most of the work, in steps of a few milliseconds, so measure before and after you change them.
- `src/content/rich-text.ts` reads and writes the marks for bold, italic and underline. `src/server/resume-pdf.tsx` draws the résumé as a PDF, and `src/server/letter-pdf.tsx` the cover letter. What they share is in `src/server/pdf.tsx`.
- `src/content/letter.ts` is the cover letter. It is private, so it stays out of `content/site.json` and only lives in the browser. The editor's preview draws it with `src/editor/LetterSheet.tsx`, in the sizes of the PDF.
- `src/editor` is the editor. `src/server` is sign-in, permissions and saving.
- `docs/owner-guide.md` is how I edit the site, put it online and fix it when something goes wrong.
- `.env.example` explains every setting.

## Using this code

© 2026 Jackson Horan. All rights reserved. The code is here to be read, so please ask before you reuse any of it. The fonts in `src/fonts` belong to their makers, and their licenses are in that folder.
