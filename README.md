# Bookstore

Simple Bookstore web app (backend + frontend) using Node.js, Express and MongoDB.

Requirements
- Node.js (16+)
- MongoDB running at `mongodb://localhost:27017/`

Install

```bash
npm install
```

Seed sample data

```bash
npm run seed
```

Start

```bash
npm start
```

Open http://localhost:3000 in your browser. The frontend fetches `/api/books` and displays all documents from the `books` collection in the `bookstore` database.

API
- `GET /api/books` — returns all books. Supports query params: `title`, `author`, `year` (case-insensitive partial match for `title` and `author`).
- `POST /api/books` — create a new book. JSON body: `{ "title": "..", "author": "..", "year": 2020 }` (`title` and `author` required).

- `GET /api/books` — returns all books. Supports query params: `title`, `author`, `year`, `genre` (case-insensitive partial match for `title`, `author`, `genre`).
- `POST /api/books` — create a new book. JSON body: `{ "title": "..", "author": "..", "genre": "..", "year": 2020 }` (`title` and `author` required).
 - `POST /api/books` — create a new book. JSON body: `{ "title": "..", "author": "..", "genre": "..", "year": 2020, "price": 19.99, "stock": 12, "isbn": "..." }` (`title` and `author` required). `price` stored as number (Double), `stock` as integer, `isbn` as string.

- `genre` can be an array. When using the frontend Add form, supply genres comma-separated (e.g. `"Fantasy, Adventure").` The API accepts an array or a single string.

- `PUT /api/books/:id` — update a book (partial). JSON body: any of `{ "title", "author", "genre", "year" }`.
- `DELETE /api/books/:id` — delete a book.

Additional fields and filters
- Documents can include richer fields: `genre` (array), `rating`, `pages`, `price`, `availability`, `stock`, `isbn`, `publisher` (object), `authorId`.
- `GET /api/books` supports extra query params: `minPrice`, `maxPrice`, `minRating`, `maxRating`, `availability` (true/false), `publisher`, `authorId`, `pagesMin`, `pagesMax`, `isbn`.

Frontend
- Use the filter form to search by title, author or year.
- Use the Add Book form to create new books; the list refreshes after adding.
