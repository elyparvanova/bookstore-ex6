# TEST_CASES — Упражнение 6 (Bookstore)

Този файл съдържа структуриран набор от тестови случаи, които да изпълнят за упражнение 6.

## 1. Пускане и подготовка
- Инсталиране:
  - `npm install` — очакване: няма грешки.
- Сийдване:
  - `npm run seed` — очакване: изход "Seeded books collection" и създаден уникален индекс върху `authors.name`.
- Стартиране:
  - `npm start` — очакване: сървърът слуша на `http://localhost:3000`.

## 2. Общи API тестове
### 2.1 GET /api/books
- Тест: `curl -sS http://localhost:3000/api/books`  
  Очакване: масив JSON с книги; всяка книга с `author` обект ако `authorId` е налично.

### 2.2 Филтриране
- По заглавие: `?title=Hobbit` — само съвпадащи записи.
- По автор: `?author=Tolkien` — съвпадащи по име (case-insensitive при server конфигурация).
- По жанрове: `?genre=Fantasy` и `?genre=Fantasy,Adventure` — правилно филтриране.
- Min/max цена: `?minPrice=10&maxPrice=20` — връща книги в диапазона.

### 2.3 POST /api/books
- Съществуващ автор (case mismatch):
  - Тяло: `{ "title":"New", "author":"j.r.r. tolkien", "genre":["Fantasy"] }`  
  - Очакване: `201 Created`, книгата има `authorId` сочещ към вече съществуващия `J.R.R. Tolkien` (не се създава нов `authors` документ).
- Нов автор (object):
  - Тяло: `{ "title":"X","author":{ "name":"New Author","country":"X" }}`  
  - Очакване: `201`, нов `authors` запис, `books.authorId` сочи към него.
- Валидация: опитай без `title` или `author` — очакване `400`.

### 2.4 PUT /api/books/:id
- Промяна на полета: title, price, stock, isbn, genre (multi).  
  - Очакване: `200` и върнат updated документ.
- Смяна на автор (by name, case variation): проверка, че се използва съществуващ author (case-insensitive).

### 2.5 DELETE /api/books/:id
- Изтриване: `DELETE` и след това `GET` не трябва да връща изтритата книга.

## 3. Тестове за data integrity
- Авторите не се дублират: опитай да добавиш книга с author "J.R.R. TOLKIEN". Очакване: `authors` все още съдържа един запис за Tolkien.
- `authorId` правилно сочи към `authors._id` при добавяне/редакция.
- `availability` е `true` ако `stock > 0`, иначе `false`.

## 4. Frontend тестове (UI)
- Зареди `http://localhost:3000`.
- Add genre (filter): въведи нов жанр в полето до филтриращия `select` и натисни `Add` — очакване: опцията се добавя и като натиснеш `Apply` резултатът се презарежда.
- Add genre (add-form): добави жанр в `Add` формата — очакване: опцията се добавя и е селектирана в add-формата.
- Add genre (modal): в `Edit` modal добави жанр — очакване: опцията се добавя и е селектирана в модала.
- Добавяне на книга чрез UI: попълни `Add book` и натисни `Add Book` — очакване: книга се появява в таблицата и `add-msg` показва успех.
- Редакция чрез модала: отвори `Edit`, промени поле и запази — очакване: таблицата се обновява.
- Изтриване и Undo: изтрий книга, използвай Undo — очакване: книгата се възстановява.

## 5. Edge cases и грешки
- Невалиден `authorId` в POST/PUT: очакване `400` или игнориране с подходящо съобщение.
- Опитай POST с голям брой жанрове/awards — сървърът да ги приеме или да върне валидна грешка (не crash).
- Спиране на MongoDB и повикване на API — очакване: `500` и запис в server лог.

## 6. Бързи curl примери
- GET всички книги:
```bash
curl -sS http://localhost:3000/api/books | jq '.'
```
- POST нова книга (пример):
```bash
curl -sS -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"The Fellowship of the Ring","author":{"name":"J.R.R. Tolkien"},"year":1954,"genre":["Fantasy"],"price":19.99}' | jq '.'
```
- PUT update:
```bash
curl -sS -X PUT http://localhost:3000/api/books/<BOOK_ID> -H 'Content-Type: application/json' -d '{"price":12.5}' | jq '.'
```
- DELETE:
```bash
curl -sS -X DELETE http://localhost:3000/api/books/<BOOK_ID> | jq '.'
```
