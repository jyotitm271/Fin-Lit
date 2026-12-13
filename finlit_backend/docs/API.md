# FinLit API reference

Interactive documentation (drf-spectacular): **`/api/docs`** (Swagger UI) and **`/api/schema`** (OpenAPI). A static copy is in `docs/openapi.yaml`.

All paths are the same as the previous Express API. Requests and responses are JSON. Errors are always
`{"message": "...", "errors"?: [{"field","message"}], "issues"?: [...]}`.
Auth: `Authorization: Bearer <access token>`.

| Status | Meaning |
|---|---|
| 400 | validation error (`errors[]` lists every field problem) |
| 401 | missing / expired / logged-out token |
| 403 | wrong role |
| 404 | not found (also used for another customer's order or complaint) |
| 409 | business-rule conflict (stock, payment state, duplicates) |
| 429 | rate limit or account lockout |

## Authentication
| Method & path | Who | Body → response |
|---|---|---|
| `POST /api/auth/register` | public | `{name,email,phone,password}` → 201 `{message, token, refresh, user}` |
| `POST /api/auth/login` | public (customers) | `{email,password}` → `{message, token, refresh, user}` |
| `POST /api/auth/admin/login` | public (admins) | same |
| `POST /api/auth/refresh` | public | `{refresh}` → `{token}` (new access token) |
| `GET /api/auth/me` | any user | → `{user}` |
| `POST /api/auth/logout` | token | optional `{refresh}` → ends the whole session |

`token` = access token (30 min). `refresh` = refresh token (8 h session, set by `SESSION_MINUTES`).
Five wrong passwords lock the account for 15 minutes (429).
Passwords: 8–72 characters, at least one letter and one number.

## Books (public read, admin write)
`GET /api/books?search=&category=` · `GET /api/books/categories` · `GET /api/books/:id` ·
`POST /api/books` · `PUT /api/books/:id` · `DELETE /api/books/:id`
Book: `{id,name,author,genre,price,stock,pages,language,publicationYear,description,image}`.
`image` may be an http(s) URL, a `/images/...` or `/media/...` path, or an uploaded `data:image/...;base64` (stored as a verified file under `/media/books/`).

## Cart (customer)
`GET /api/cart` · `POST /api/cart/items {bookId,quantity}` · `PUT /api/cart/items/:bookId {quantity}` ·
`DELETE /api/cart/items/:bookId` · `DELETE /api/cart` · `POST /api/cart/buy-now` · `POST /api/cart/validate`
→ `{cart: {items, itemCount, subtotal, deliveryCharge, total, adjusted, freeDeliveryThreshold}}`.
Delivery: Rs. 100 below Rs. 1,000, free from Rs. 1,000.

## Orders, payment, receipt (customer)
`POST /api/orders {delivery}` · `GET /api/orders` · `GET /api/orders/:id` · `POST /api/orders/:id/cancel` ·
`GET /api/orders/:id/receipt` · `GET /api/orders/:id/payment` · `POST /api/orders/:id/payment {transactionId,note}`

A customer's payment submission never changes the status; it stays **Pending** until an admin verifies it.

## Admin
`GET /api/admin/dashboard` · `GET /api/admin/customers` · `GET /api/admin/orders?search=&status=&paymentStatus=` ·
`GET /api/admin/orders/:id` · `PATCH /api/admin/orders/:id/status {status,note}` (Processing→Shipped→Out for Delivery→Delivered; forward only; requires a verified payment) ·
`GET /api/admin/payments?search=&status=` · `POST /api/admin/payments/:reference/verify {transactionId,amountReceived,note}` ·
`POST /api/admin/payments/:reference/reject {note}` (payment Failed, order Cancelled, stock restored) ·
`GET /api/admin/grievances?search=&status=` · `PATCH /api/admin/grievances/:id {status,response}` ·
`GET /api/admin/reports/:type?from=YYYY-MM-DD&to=YYYY-MM-DD` — type is one of `overview sales payments customers inventory grievances` (dates are Nepal calendar days).

## Grievances (customer)
`POST /api/grievances {category,subject,message,orderId?}` · `GET /api/grievances` · `GET /api/grievances/:id`

## Financial knowledge (public, read-only)
| Path | Notes |
|---|---|
| `GET /api/knowledge/pillars` | 4 pillars |
| `GET /api/knowledge/topics?pillarId=PIL-003` | 13 topics, optionally by pillar |
| `GET /api/knowledge/problems` | 40 problems |
| `GET /api/knowledge/books?q=&topic=&level=&page=&limit=` | server-side pagination (limit ≤ 50); `q` searches title, description and SEO keywords; `topic` is a concept id such as `FL01_BUDGET`; `level` is `foundational`/`intermediate`/`advanced` → `{books, pagination:{page,limit,total,pages}}` |
| `GET /api/knowledge/books/:knowledgeId` | e.g. `BK-0001` |
| `POST /api/knowledge/match-problem {text}` | English or Nepali; up to 3 matches by trigger-keyword hits |
| `GET /api/knowledge/problems/:problemId/books` | the problem's curated reading list |
| `POST /api/knowledge/recommendations {concepts, userLevel, limit}` | `userLevel`: unknown/beginner/developing/proficient/advanced |

Every record is `{id, knowledgeId, recordType, catalogue, details}` where `catalogue` / `details` are the
original `knowladge_catalogue` / `knowladge_details` JSONB documents, unchanged.
Matching and scoring call the SQL functions `fn_match_problem` and `fn_recommend_books` that come with your catalogue file.
