# Adventure Book: frontend

Angular frontend of the **Adventure Book** application: a library of interactive books, and a
game screen where each choice leads to a new section, with consequences on the player's health.

The backend (Spring Boot, hexagonal) lives in a separate project, [`adventure`](../adventure).
Its README explains the game rules, how the provided books are handled, and the design
decisions.

| Objective | Where |
| --- | --- |
| 1. Library: list, search and filter the books | features/library |
| 2. Play a book without consequences | features/game |
| 3. Play with consequences and health | features/game |
| 4. (extra) Save the progression | "Save Progress" in the game, "Continue" in the library |
| 5. (extra) Add new books | "Add a book" in the library |

---

## Quick start

**Requirements:** Node.js 22.22+, 24.15+ or 26, and npm. The backend must be running on port
8080 (see the [backend README](../adventure/README.md#quick-start)).

```bash
npm install
npm start          # http://localhost:4200, calls to /api go to localhost:8080
```

| Script | Purpose |
| --- | --- |
| npm start | Development server with live reload |
| npm test | Unit tests (Vitest), watch mode |
| npm run test:ci | Unit tests, single run |
| npm run lint | ESLint (angular-eslint, type-checked rules) |
| npm run build | Production build (browser + SSR server) |
| npm run serve:ssr | Runs the built SSR server on port 4000 |

To play: start **"The Lost Temple"**. It is the demo book added by the backend, because none
of the provided books passes the validation rules.

---

## Docker

`docker-compose.yml` runs the backend, the frontend and RustFS (the book storage) together. It expects the two projects
side by side:

```text
projects/
├── adventure/       ← backend (Maven)
└── adventureWeb/    ← this project
```

```bash
docker compose up -d --build
```

| Service | URL | Notes |
| --- | --- | --- |
| web | http://localhost:4200 | SSR server; forwards /api to the api service |
| api | http://localhost:8080 | Builds the backend with Maven (all tests run during the build) |
| rustfs | http://localhost:9001/rustfs/console/ | Web console of the book storage (S3 API on port 9000); user rustfsadmin, password rustfsadmin |

- **Books:** with Docker the backend keeps the books in RustFS (bucket adventure-books)
  instead of files. On the first start it copies the provided books into the bucket exactly
  as they are; uploaded books go to the bucket too. To check the files, open the console
  (http://localhost:9001/rustfs/console/, user `rustfsadmin`, password `rustfsadmin`) and
  browse the bucket `adventure-books`, folder `books/`. See "Book storage" in the backend README.
- **Credentials:** rustfsadmin by default; set `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY`
  (in the shell or in `.env`) to change them for both RustFS and the backend.
- **Data:** the books are kept in the `rustfs-data` volume and saved games in the
  `adventure-games` volume, so they survive a rebuild. `docker compose down -v` removes both
  and starts over with the provided books only.
- **Startup order:** `api` waits until RustFS answers; `web` only starts once `api` answers its
  health check.
- **Debugging:** port 8000 is open for a Java remote debugger.

### Where the backend is: BACKEND_DIR

The `api` service builds the backend from its source folder. That folder is given by the
`BACKEND_DIR` variable, used in `docker-compose.yml`:

```yaml
  api:
    build:
      additional_contexts:
        backend: ${BACKEND_DIR:-../adventure}
```

`BACKEND_DIR` is an environment variable read by Docker Compose, not a file of the project.
When it is not set, Compose uses `../adventure`, relative to this folder.

**With the two projects side by side, as shown above, there is nothing to set.**

When the backend is elsewhere, set the variable in one of these ways:

- **For one command**, in a terminal opened in this folder:

  ```bash
  # Linux, macOS, Git Bash
  BACKEND_DIR=/path/to/adventure docker compose up -d --build
  ```

  ```powershell
  # Windows PowerShell
  $env:BACKEND_DIR = "C:\path\to\adventure"
  docker compose up -d --build
  ```

- **Permanently**, in a `.env` file next to `docker-compose.yml`, which Compose reads on its own:

  ```text
  BACKEND_DIR=C:/path/to/adventure
  ```

To check which folder Compose will use, run `docker compose config` and look for the
`backend:` line under `additional_contexts`.

---

## How it works

### Talking to the API

The frontend always calls a relative `/api`, so no backend address is written in the code,
and CORS never comes into play:

- **`npm start`:** `proxy.conf.json` forwards `/api` to `localhost:8080`.
- **SSR server (production, Docker):** `src/api-proxy.ts` forwards `/api` to `API_TARGET`
  (`http://api:8080` inside Docker).

### Rendering

- **The library is prerendered at build time.** The book list is fetched in the browser,
  since the API is not running during the build.
- **The game screen is rendered in the browser only.** It depends on a game id that exists
  only at runtime.
- **The SSR server only answers known hosts** (`security.allowedHosts`, extendable with
  `NG_ALLOWED_HOSTS`), and trusts the `X-Forwarded-*` headers from the Apache proxy.

### Library (objective 1)

- **Search:** by title, author, category or tag. The API is called 300 ms after the user
  stops typing.
- **Filters:** by category (the chips come from the books loaded) and by difficulty.
- **Cards:** description, difficulty, category, estimated duration, chapters and tags.
- **Invalid books:** shown with a dashed border, the reasons they cannot be played, and a
  disabled "Unavailable" button.
- **States:** loading, nothing found (with "Clear filters"), and server unreachable (with
  "Try again").

### Game (objectives 2 and 3)

- **Header:** back to the library, book title, health meter, Save Progress, pause.
- **Section:** "Chapter N" (the JSON sections have no titles), the text split in
  paragraphs, and the numbered choices.
- **Consequences:** the consequence of the last choice is shown with its effect (−6 in red,
  +4 in green).
- **Health:** the meter turns red at 3 or less, and stretches when healing goes beyond 10.
- **Endings:** "The End" or "You have perished", each with "Back to Library" and "Play again".
- **Rules:** all game rules live in the backend; the screen only displays the state the API
  returns.

### Saved progress (objective 4)

- **Saving:** "Save Progress" (or "Save & quit" from the pause dialog) pins the game to the
  library. From then on it stays in sync with every choice.
- **Resuming:** the book's card shows "Saved … · Chapter N · health", with "Continue" and
  "Start over".
- **Clean-up:** a saved game is dropped when the game ends, or when the server no longer
  knows it.
- **Storage:** saves are kept in `localStorage`. There are no user accounts, and the games
  themselves are stored by the backend.

### Adding books (objective 5)

- **Upload:** "Add a book" opens a dialog to send a JSON file **as it is**, with an optional
  category (existing ones are suggested), tags and description.
- **Before sending:** a file is required, up to 1 MB.
- **Server answers:** a book breaking the rules is added and reported as not playable. A file
  that is not a book, or an id that already exists, is explained inside the dialog.

---

## Technical choices

| Topic | Choice |
| --- | --- |
| Framework | Angular 22: standalone components, signals, zoneless change detection, rxResource |
| UI | Angular Material 3, with a theme generated from the design's colors (src/_theme-colors.scss) and the design's serif typography |
| Icons | Material Symbols served from the npm package (material-symbols), with no CDN, so the app works offline and on networks blocking Google Fonts |
| Rendering | @angular/ssr with an Express server |
| Type safety | Strict TypeScript, including noUncheckedIndexedAccess, exactOptionalPropertyTypes and strict templates |
| Tests | Vitest with HttpTestingController; component tests drive the real templates |
| Accessibility | Labelled controls, role="alert"/status for messages, focus moved to the new chapter after each choice, health exposed as a meter |

### Project structure

```text
src/app
├── core
│   ├── api          BookApi, GameApi (HTTP)
│   ├── models       Book, Game, ApiProblem (mirror the backend DTOs)
│   └── storage      SavedGames (localStorage)
└── features
    ├── library      library page, book card, add-book dialog
    └── game         game page, game header, pause dialog
```

### Differences from the design

The JSON sections have no titles, hints or requirements ("The Cave Entrance", "Requires
Strength"). The game screen shows "Chapter N" instead, and the choices show their text only.
