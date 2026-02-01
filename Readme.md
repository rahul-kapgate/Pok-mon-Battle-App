# Pokémon Battle App (FastAPI + PostgreSQL + Vanilla JS UI)

A small app to:
- Browse Pokémons (filter/search)
- Build a team of **exactly 6** Pokémons (duplicates allowed)
- Save/view teams
- Simulate a battle between two teams and show round-by-round results

---

## Tech Stack

**Backend**
- Python + FastAPI
- PostgreSQL

**Frontend**
- Plain HTML + CSS + Vanilla JS

---

## Project Structure

```
.
├── backend
│   └── app
│       ├── api
│       ├── core
│       ├── db
│       ├── schemas
│       ├── services
│       └── utils
└── frontend
    ├── index.html
    ├── styles.css
    └── app.js
```

---

## Prerequisites

- Python 3.11+ (works with 3.13 too)
- PostgreSQL 14+
- Node.js (optional) — only if you want a local web server other than Python’s

---

## Database Setup (Required)

### 1) Create a database

Example:

```sql
CREATE DATABASE pokemon_battle;
```

### 2) Run schema scripts

From your PostgreSQL client (psql / PGAdmin / DBeaver):

Create tables + constraints:

```
psql -d pokemon_battle -f backend/app/db/sql/schema.sql
```

Create DB objects required for requirements 4 & 5:

```
psql -d pokemon_battle -f backend/app/db/sql/requirements_4_5.sql
```

These scripts are required to be submitted with the repository.

### Environment Variables (.env)

Create a `.env` inside `backend/` (or wherever your backend reads env from):

Example `backend/.env`:

```
DATABASE_URL=postgresql+psycopg2://postgres:password@localhost:5432/pokemon_battle
# If using async:
# DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/pokemon_battle
CORS_ORIGINS=http://127.0.0.1:5500,http://localhost:5500,http://127.0.0.1:8080
```

### Run Backend Locally

1) Create virtual environment (recommended)

From `backend/`:

```
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Mac/Linux:
source .venv/bin/activate
```

2) Install dependencies

```
pip install -r requirements.txt
```

3) Start server

```
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend will run at:

http://127.0.0.1:8000

### Run Frontend Locally

Open the `frontend/` folder using any static server:

**Option A: VSCode Live Server**

Right click `frontend/index.html` → “Open with Live Server”

**Option B: Python static server**

From `frontend/`:

```
python -m http.server 5500
```

Open:

http://127.0.0.1:5500