# FinLit-Final: React + Vite frontend, Django + PostgreSQL backend

The React app is the same application (same pages, styling and behaviour). The Node/Express/MySQL backend
was replaced by `finlit_backend/` (Django, Django REST Framework, PostgreSQL). Every API path, request field,
response shape and status code of the old backend is preserved.

```
React + Vite  ──Axios /api──▶  Django REST Framework  ──ORM / JSONB──▶  PostgreSQL
                                   (JWT, roles)                         ├─ business tables
                                                                        └─ financial_knowledge_catalogue (1,057 records)
```

| Old (Express) | New (Django app) | PostgreSQL tables |
|---|---|---|
| auth, JWT, lockout | `accounts` | `users`, `token_blacklist_*` |
| books | `bookstore` | `books` |
| cart | `cart` | `cart_items` |
| orders | `orders` | `orders`, `order_items`, `order_status_history` |
| payments, receipts | `payments` | `payments`, `receipts` |
| financial knowledge | `financial_knowledge` | `financial_knowledge_catalogue` (your SQL file, unmodified) |
| grievances | `grievances` | `grievances` |
| admin dashboard / customers | `dashboard` | (read-only queries) |
| admin reports | `reports` | (read-only queries) |

## Requirements
Python 3.10+ · PostgreSQL 14+ (the catalogue needs JSONB and GIN indexes) · Node 20+

## 1. Database
```sql
-- as the postgres superuser
CREATE ROLE finlit LOGIN PASSWORD 'choose-a-password';
CREATE DATABASE finlit_db OWNER finlit;
```

## 2. Backend
```bash
cd finlit_backend
python -m venv .venv && source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                       # then edit it (see below)
python -c "import secrets; print(secrets.token_urlsafe(48))"   # paste as DJANGO_SECRET_KEY

python manage.py migrate              # business tables
python manage.py import_catalogue     # financial catalogue (see "Catalogue" below)
python manage.py seed_books           # the 40 starter books of the old sample-data.sql
python manage.py create_admin         # uses ADMIN_EMAIL / ADMIN_PASSWORD from .env
python manage.py runserver 8000
```
Required in `.env`: `DJANGO_SECRET_KEY`, `DB_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ characters, letters and numbers).
API docs: http://localhost:8000/api/docs

## 3. Frontend
```bash
npm install
npm run dev          # http://localhost:5173 ; /api and /media are proxied to Django on :8000
```
If the API lives on another host, build with `VITE_API_URL=https://api.example.com/api` and set `CLIENT_ORIGIN`
(CORS) and `MEDIA_PUBLIC_BASE=https://api.example.com` in the backend `.env`.

## Financial catalogue import
`finlit_backend/data/financial_knowledge_catalogue.sql` is your file, byte for byte. `import_catalogue` runs it
**without its `DROP TABLE` line and its own BEGIN/COMMIT**, inside one transaction, then verifies:
4 pillars, 13 topics, 40 problems, 1,000 books; unique knowledge ids; every recommended book and parent id exists.

* Safe to repeat: if the table already exists with the expected counts, nothing is changed.
* If the table exists with *different* content, the command stops and changes nothing.
* The Django model is `managed = False`, so migrations never create, alter or drop that table.
* The file also creates the view `v_books` and functions `fn_match_problem` / `fn_recommend_books` / `fn_problem_books`; the API uses the first two.

## Migrating your existing MySQL data (optional)
Only needed if the old MySQL database holds real customers, orders, etc.
```bash
# in .env: MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE
python manage.py migrate
python manage.py import_catalogue
python manage.py migrate_from_mysql --dry-run     # full run, then rolls back
python manage.py migrate_from_mysql               # do it
python manage.py create_admin                     # only if the admin was not in the MySQL data
```
Copies users (with their original ids), books, carts, orders, order lines, tracking history, payments,
receipts and grievances in **one transaction**, preserving ids and timestamps. It only reads MySQL, and refuses to
run if the PostgreSQL tables already contain data. Existing bcrypt passwords keep working and are re-hashed
with PBKDF2 at each user's next login. Old login sessions are not carried over, so everyone signs in again.
Book images stored as `images/...` become `/images/...`; embedded `data:` images become files in `media/books/`.

## Tests
```bash
cd finlit_backend && python manage.py test tests      # 26 API tests (creates and drops its own test database)
npm run test:ui                                       # 19 full-stack tests: real React app + real Django + PostgreSQL
```
`test:ui` rebuilds a throw-away database `finlit_e2e` (the DB role needs CREATEDB); set `PYTHON=python3` if needed.

## Behaviour notes
* **Auth:** access token 30 min + refresh token for an 8 h session (`ACCESS_TOKEN_MINUTES`, `SESSION_MINUTES`). The React client renews the access token silently. Logout revokes the whole session on the server. "Remember me" still chooses localStorage vs sessionStorage.
* **Payments:** a customer's submission never marks a payment Paid. Only `POST /api/admin/payments/:reference/verify` does (and issues the receipt). Transaction IDs are unique, ignoring case.
* **Stock:** checkout locks rows (`SELECT … FOR UPDATE`) in a fixed order, so the last copy can be sold only once. Rejecting or cancelling restores stock exactly once.
* **Time:** stored in UTC; order ids and report days follow Asia/Kathmandu.
* **Rate limits:** per process (memory). With several workers, configure a shared Django cache (e.g. Redis).
* **Production:** `DEBUG=false`, `HTTPS_ONLY=true`, `ALLOWED_HOSTS`, serve `/media` from your web server, run under gunicorn/uvicorn.

## Changes you might not expect
1. **Admin can now edit seeded books.** The old validator rejected relative image paths like `images/books/book001.jpg`, so saving a price change on a starter book failed. Seeded paths are now `/images/...` (which also makes covers load on `/books/:id`) and the validator accepts them.
2. **Uploaded covers** are stored as files under `media/books/` (verified with Pillow) instead of as `data:` text in the database.
3. **`BOOK004` has no cover file** in `public/images/books/` (it was missing in your project too).
4. The old `backend/` folder (Node) and `FINANCIAL_KNOWLEDGE_INTEGRATION.md` were removed from this copy; your original zip still has them.
