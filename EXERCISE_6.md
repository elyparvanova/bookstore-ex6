# Упражнение 6 — Bookstore (Node.js + Express + MongoDB + Bootstrap)

Цел: Да изучат и приложат пълен CRUD стек: бекенд на Node/Express, MongoDB като NoSQL DB и статичен frontend с Bootstrap + ванила JS.

---

## 1. Необходими инструменти
- Node.js + npm (LTS версия)  
- MongoDB (локален инстанс, слушащ на `mongodb://localhost:27017`)  
- Редактор (пр. VS Code)  
- Опционално: `curl`, Postman

## 2. Избор на технологии и архитектура
- Backend: Node.js + Express — REST API endpoints за `books` (GET/POST/PUT/DELETE).  
- Database: MongoDB — две колекции: `authors` (нормализирани автори) и `books` (реферира `authorId`).  
- Frontend: Vanilla JavaScript + Bootstrap (CDN) — табличен изглед, модален редактор, формуляр за добавяне.  
- Архитектура: REST API + статични файлове, сървърът отговаря за business logic (author lookup/creation, updates, validation).

## 3. Структура на проекта (важни файлове)
- `server.js` — Express сървър, Mongo връзка, CRUD маршрути за `books` (+ author lookup/merge).  
- `seed.js` — създава `authors` и `books` sample, добавя уникален индекс на `authors.name` с case-insensitive collation.  
- `frontend/index.html` — UI, Bootstrap, таблица, Add форма, Edit modal.  
- `frontend/app.js` — клиентска логика: `loadBooks()`, `openEditModal()`, add/edit/delete, dynamic genre add, undo.  
- `frontend/styles.css` — допълнителни стилове.  
- `scripts/inspect.js` — помощна скрипт за проверка на колекции и семпли.

## 4. Инсталация и старт (за студентите)
1. Клонирайте/вземете проекта.  
2. Инсталирайте зависимости:
```bash
npm install
```
3. Сийднете тестови данни (създава authors индекс):
```bash
npm run seed
```
4. Стартирайте приложението:
```bash
npm start
```
5. Отворете UI: `http://localhost:3000`.

---

## 5. Детайли за бекенда (важни поведения)
- `GET /api/books`  
  - Поддържа филтри чрез query-параметри: `title`, `author`, `genre` (comma-separated), `year`, `minPrice`, `maxPrice`, `minRating`, `availability`, `publisher`, `authorId`, `isbn`, `pages` диапазони и други.  
  - Използва aggregation pipeline с `$lookup` върху `authors` и `$unwind` с `preserveNullAndEmptyArrays` за попълване на `author` обект (ако `authorId` е налично).

- `POST /api/books`  
  - Приема `author` (string или object) или `authorId`.  
  - Ако е подадено `authorId` — валидира и използва, ако съществува.  
  - Ако е подадено `author` (string): търси автор в `authors` по `name` (case-insensitive колация); използва съществуващ `_id` или създава нов `authors` документ.  
  - Ако е подадено `author` (object): създава/намира автор, при нужда записва допълнителни полета (`country`, `birthYear`, `awards`).  
  - Записва `authorId` в `books` и typed полета (числа) като `price`, `stock`; задава `availability` на база `stock`.

- `PUT /api/books/:id`  
  - Подобна логика за author update/lookup/merge като `POST`.  
  - Обновява полетата и връща актуализирания документ.

- `DELETE /api/books/:id` — изтриване по `_id`.

## 6. DB схема и индекси
- `authors` документ:
```js
{ _id, name, country?, birthYear?, awards?: [{ name, year? }, ...] }
```
- `books` документ:
```js
{ _id, title, author (name string), authorId (ObjectId), genre: [..], year, price, stock, isbn, rating, pages, availability, publisher: { name, country, founded } }
```
- В `seed.js` се създава уникален индекс `authors.createIndex({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })` за case-insensitive dedupe.

## 7. Frontend — ключови функции
- `loadBooks(filters)` — зарежда книги от `/api/books` и попълва `#books-table`.  
- `renderBookRow(book)` — създава ред в таблицата с икони Edit/Delete.  
- `openEditModal(book)` — попълва modal формата и изпраща `PUT` при submit.  
- `#add-form` — изпраща `POST /api/books` с `author` като обект (ако има country/birthYear/awards полета).  
- Dynamic genres: input + `Add` до всеки genre-`select`; функция `addGenreToSelects(name)` добавя `<option>` във всички `select[name="genre"]`, маркира новата опция в текущия формуляр (при нужда) и диспатчва `change`.  
- Undo bar: прост undo за add/edit/delete с кратък таймаут.

## 8. Тестови случаи 
(включен подробно; най-важните тестове):
- Успешна инсталация и `npm run seed`.  
- `GET /api/books` връща всички книги с попълнен `author` когато `authorId` е наличен.  
- Филтриране по `genre`, `author`, `title`, `year`, `price` работи.  
- `POST /api/books` с `author` (string с различен case) **не** създава дублиращ `authors` запис (case-insensitive lookup).  
- `POST /api/books` с `author` object създава и асоциира нов author.  
- `PUT /api/books/:id` обновява author, genre, price, stock и др.  
- `DELETE /api/books/:id` премахва книга.  
- Frontend: добавяне на жанр чрез `Add` добавя опцията във всички `select` полета; добавяне/редакция през UI рефрешва таблицата.  
- Undo работи за add/edit/delete.

## 9. Как работи асоциирането на author?
1. Клиентът може да прати `authorId` (ObjectId) — сървърът валидира и ако авторът съществува, директно използва това `_id`.  
2. Ако няма `authorId`, но има `author` string, сървърът търси `authors` по `name` с case-insensitive колация; ако намери — използва `_id`, иначе създава нов author и използва `insertedId`.  
3. Ако клиентът прати `author` обект с допълнителни полета, те се записват в `authors` (при нов запис) или се merge-ват при съществуващ (update non-empty полета).

## 10. Задание 
- Добавете pagination и sorting към `GET /api/books`.  
- Създайте CRUD UI за `authors`.  
- Добавете unit/integration тестове за API endpoint-ите (mocha/jest + supertest).

## 11. Често срещани проблеми и решения
- CDN SRI грешки: ако Bootstrap CDN не се зарежда поради integrity, премахнете `integrity`/`crossorigin` или обновете стойностите.  
- Case-sensitive търсене: използвайте `collation` при `findOne` ако имате индекс с колация.  
- Липса на `books-table` в DOM: добавете guard в `loadBooks()` за graceful fallback.



