const express = require('express');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');

const MONGO_URL = 'mongodb://localhost:27017';
const DB_NAME = 'bookstore';
const PORT = process.env.PORT || 3000;

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

let booksColl;
  let authorsColl;

async function main() {
  const client = new MongoClient(MONGO_URL);
  await client.connect();
  const db = client.db(DB_NAME);
  booksColl = db.collection('books');
  authorsColl = db.collection('authors');

  // GET /api/books?title=..&author=..&year=..
  app.get('/api/books', async (req, res) => {
    try {
      const {
        title,
        author,
        year,
        genre,
        minPrice,
        maxPrice,
        minRating,
        maxRating,
        availability,
        publisher,
        authorId,
        pagesMin,
        pagesMax,
        isbn
      } = req.query;

      const q = {};
      const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (title) q.title = { $regex: new RegExp(escapeRegex(title), 'i') };
      if (author) q.author = { $regex: new RegExp(escapeRegex(author), 'i') };
      if (genre) {
        // allow comma-separated genres, match array membership or string
        const genres = String(genre).split(',').map(s => s.trim()).filter(Boolean);
        if (genres.length === 1) q.genre = genres[0];
        else q.genre = { $in: genres };
      }
      if (year) {
        const y = Number(year);
        if (!Number.isNaN(y)) q.year = y;
      }
      if (minPrice || maxPrice) {
        q.price = {};
        if (minPrice && !Number.isNaN(Number(minPrice))) q.price.$gte = Number(minPrice);
        if (maxPrice && !Number.isNaN(Number(maxPrice))) q.price.$lte = Number(maxPrice);
        if (Object.keys(q.price).length === 0) delete q.price;
      }
      if (minRating || maxRating) {
        q.rating = {};
        if (minRating && !Number.isNaN(Number(minRating))) q.rating.$gte = Number(minRating);
        if (maxRating && !Number.isNaN(Number(maxRating))) q.rating.$lte = Number(maxRating);
        if (Object.keys(q.rating).length === 0) delete q.rating;
      }
      if (availability !== undefined) {
        if (availability === 'true' || availability === '1') q.availability = true;
        else if (availability === 'false' || availability === '0') q.availability = false;
      }
      if (publisher) q['publisher.name'] = { $regex: new RegExp(escapeRegex(publisher), 'i') };
      if (authorId) {
        try {
          const id = new ObjectId(authorId);
          q.authorId = id;
        } catch (e) {
          // ignore invalid id
        }
      }
      if (pagesMin || pagesMax) {
        q.pages = {};
        if (pagesMin && !Number.isNaN(Number(pagesMin))) q.pages.$gte = Number(pagesMin);
        if (pagesMax && !Number.isNaN(Number(pagesMax))) q.pages.$lte = Number(pagesMax);
        if (Object.keys(q.pages).length === 0) delete q.pages;
      }
      if (isbn) q.isbn = isbn;

      // use aggregation to populate author document when available
      const pipeline = [{ $match: q }];
      pipeline.push({
        $lookup: {
          from: 'authors',
          localField: 'authorId',
          foreignField: '_id',
          as: 'author'
        }
      });
      pipeline.push({ $unwind: { path: '$author', preserveNullAndEmptyArrays: true } });

      const books = await booksColl.aggregate(pipeline).toArray();
      res.json(books);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to fetch books' });
    }
  });

  // POST /api/books
  app.post('/api/books', async (req, res) => {
    try {
      const { title, author, year, genre, price, stock, isbn, authorId } = req.body;
      if (!title || (!author && !authorId)) return res.status(400).json({ error: 'title and author (or authorId) are required' });

      const doc = { title: String(title) };
      let useAuthorId = null;

      // if client supplied authorId, try to use it
      if (authorId) {
        try {
          const aId = new ObjectId(authorId);
          const found = await authorsColl.findOne({ _id: aId });
          if (found) useAuthorId = aId;
        } catch (e) {
          // ignore invalid id
        }
      }

      // handle author as string or object
      if (!useAuthorId && author) {
        if (typeof author === 'string') {
          const name = String(author).trim();
          let found = await authorsColl.findOne({ name }, { collation: { locale: 'en', strength: 2 } });
          if (!found) {
            const aDoc = { name };
            const r = await authorsColl.insertOne(aDoc);
            useAuthorId = r.insertedId;
          } else {
            useAuthorId = found._id;
          }
          doc.author = name;
        } else if (typeof author === 'object' && author.name) {
          const name = String(author.name).trim();
          let found = await authorsColl.findOne({ name }, { collation: { locale: 'en', strength: 2 } });
          const aDoc = { name };
          if (author.country) aDoc.country = String(author.country);
          if (author.birthYear) {
            const by = Number(author.birthYear);
            if (!Number.isNaN(by)) aDoc.birthYear = by;
          }
          if (Array.isArray(author.awards)) aDoc.awards = author.awards;

          if (!found) {
            const r = await authorsColl.insertOne(aDoc);
            useAuthorId = r.insertedId;
          } else {
            useAuthorId = found._id;
            // merge/update provided non-empty fields
            const set = {};
            if (aDoc.country) set.country = aDoc.country;
            if (aDoc.birthYear) set.birthYear = aDoc.birthYear;
            if (aDoc.awards) set.awards = aDoc.awards;
            if (Object.keys(set).length) await authorsColl.updateOne({ _id: useAuthorId }, { $set: set });
          }
          doc.author = name;
        }
      }

      if (useAuthorId) doc.authorId = useAuthorId;
      if (genre !== undefined && genre !== null && genre !== '') doc.genre = genre;
      if (year !== undefined && year !== null && year !== '') {
        const y = Number(year);
        if (!Number.isNaN(y)) doc.year = y;
      }
      if (price !== undefined && price !== null && price !== '') {
        const p = Number(price);
        if (!Number.isNaN(p)) doc.price = p;
      }
      if (stock !== undefined && stock !== null && stock !== '') {
        const s = parseInt(stock, 10);
        if (!Number.isNaN(s)) doc.stock = s;
      }
      if (isbn !== undefined && isbn !== null && isbn !== '') doc.isbn = String(isbn);

      // set availability by stock if not provided
      if (doc.stock !== undefined) doc.availability = doc.stock > 0;

      const result = await booksColl.insertOne(doc);
      const inserted = await booksColl.findOne({ _id: result.insertedId });
      res.status(201).json(inserted);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to add book' });
    }
  });

  // PUT /api/books/:id
  app.put('/api/books/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { title, author, year, genre, price, stock, isbn, authorId } = req.body;
      const update = {};
      if (title !== undefined) update.title = String(title);
      if (genre !== undefined) update.genre = genre;
      if (year !== undefined && year !== null && year !== '') {
        const y = Number(year);
        if (!Number.isNaN(y)) update.year = y;
      }
      if (price !== undefined) {
        const p = Number(price);
        if (!Number.isNaN(p)) update.price = p;
      }
      if (stock !== undefined) {
        const s = parseInt(stock, 10);
        if (!Number.isNaN(s)) update.stock = s;
        update.availability = update.stock !== undefined ? update.stock > 0 : undefined;
      }
      if (isbn !== undefined) update.isbn = isbn;

      // handle author updates: may be string, object or authorId
      if (authorId) {
        try {
          const aId = new ObjectId(authorId);
          const found = await authorsColl.findOne({ _id: aId });
          if (found) {
            update.authorId = aId;
            update.author = found.name;
          }
        } catch (e) {}
      } else if (author !== undefined) {
        if (typeof author === 'string') {
          const name = String(author).trim();
          let found = await authorsColl.findOne({ name }, { collation: { locale: 'en', strength: 2 } });
          if (!found) {
            const r = await authorsColl.insertOne({ name });
            update.authorId = r.insertedId;
          } else {
            update.authorId = found._id;
          }
          update.author = name;
        } else if (typeof author === 'object' && author.name) {
          const name = String(author.name).trim();
          let found = await authorsColl.findOne({ name }, { collation: { locale: 'en', strength: 2 } });
          const aDoc = { name };
          if (author.country) aDoc.country = String(author.country);
          if (author.birthYear) {
            const by = Number(author.birthYear);
            if (!Number.isNaN(by)) aDoc.birthYear = by;
          }
          if (Array.isArray(author.awards)) aDoc.awards = author.awards;
          if (!found) {
            const r = await authorsColl.insertOne(aDoc);
            update.authorId = r.insertedId;
          } else {
            update.authorId = found._id;
            const set = {};
            if (aDoc.country) set.country = aDoc.country;
            if (aDoc.birthYear) set.birthYear = aDoc.birthYear;
            if (aDoc.awards) set.awards = aDoc.awards;
            if (Object.keys(set).length) await authorsColl.updateOne({ _id: update.authorId }, { $set: set });
          }
          update.author = name;
        }
      }
      if (!Object.keys(update).length) return res.status(400).json({ error: 'No fields to update' });

      const { ObjectId } = require('mongodb');
      const _id = ObjectId.isValid(id) ? new ObjectId(id) : null;
      if (!_id) return res.status(400).json({ error: 'Invalid id' });

      const result = await booksColl.findOneAndUpdate({ _id }, { $set: update }, { returnDocument: 'after' });
      if (!result.value) return res.status(404).json({ error: 'Not found' });
      res.json(result.value);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to update book' });
    }
  });

  // DELETE /api/books/:id
  app.delete('/api/books/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { ObjectId } = require('mongodb');
      const _id = ObjectId.isValid(id) ? new ObjectId(id) : null;
      if (!_id) return res.status(400).json({ error: 'Invalid id' });

      const result = await booksColl.deleteOne({ _id });
      if (result.deletedCount === 0) return res.status(404).json({ error: 'Not found' });
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Failed to delete book' });
    }
  });

  app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

main().catch(err => {
  console.error('Failed to start server', err);
  process.exit(1);
});
