# Open Gantt Planner

A small open-source React + SQLite Gantt planner.

The public repository contains only the application code and example seed data. Your real plan is stored locally in `data/gantt.db`, which is ignored by Git.

## Run locally

```bash
npm install
npm run db:init
npm start
```

Open the URL printed by Vite, usually:

```text
http://localhost:5173
```

## Seed example data

```bash
npm run db:seed
npm start
```

## Private data rule

Do not commit your database. These files are ignored by `.gitignore`:

```text
data/*.db
data/*.sqlite
data/*.sqlite3
```

So your public GitHub repo can show the code, while your personal Gantt chart stays only on your computer.

## How to use your own SQLite file

Put your private database here:

```text
data/gantt.db
```

Then run:

```bash
npm start
```

## API

- `GET /api/tasks` - list tasks
- `POST /api/tasks` - create task
- `PUT /api/tasks/:id` - update task
- `DELETE /api/tasks/:id` - delete task and children
- `GET /api/export-json` - export data as JSON
- `POST /api/import-json` - import JSON data

## Donation button

This project is ready for a future donation button. Recommended options:

- GitHub Sponsors
- Buy Me a Coffee
- Ko-fi
- Stripe payment link

Put your donation link in the header or README when you are ready.
