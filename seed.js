const { MongoClient } = require('mongodb');

const MONGO_URL = 'mongodb://localhost:27017';
const DB_NAME = 'bookstore';

async function seed() {
  const client = new MongoClient(MONGO_URL);
  await client.connect();
  const db = client.db(DB_NAME);
  const books = db.collection('books');
  const authors = db.collection('authors');

  // ensure index on authors.name for fast lookup and de-duplication (case-insensitive)
  await authors.createIndex({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

  await books.deleteMany({});
  await authors.deleteMany({});

  const a1 = await authors.insertOne({
    name: 'J.R.R. Tolkien',
    country: 'United Kingdom',
    birthYear: 1892,
    awards: [ { name: 'Order of the British Empire', year: 1972 } ]
  });
  const a2 = await authors.insertOne({
    name: 'George Orwell',
    country: 'United Kingdom',
    birthYear: 1903,
    awards: [ { name: 'Prometheus Hall of Fame Award', year: 1984 } ]
  });
  const a3 = await authors.insertOne({
    name: 'Robert C. Martin',
    country: 'United States',
    birthYear: 1952,
    awards: []
  });

  await books.insertMany([
    {
      title: 'The Hobbit',
      author: 'J.R.R. Tolkien',
      authorId: a1.insertedId,
      year: 1937,
      genre: ['Fantasy', 'Adventure'],
      price: 14.99,
      stock: 10,
      isbn: '9780618968633',
      rating: 4.8,
      pages: 310,
      availability: true,
      publisher: { name: 'George Allen & Unwin', country: 'United Kingdom', founded: 1911 }
    },
    {
      title: '1984',
      author: 'George Orwell',
      authorId: a2.insertedId,
      year: 1949,
      genre: ['Dystopian', 'Political Fiction'],
      price: 9.99,
      stock: 12,
      isbn: '9780451524935',
      rating: 4.7,
      pages: 328,
      availability: true,
      publisher: { name: 'Secker & Warburg', country: 'United Kingdom', founded: 1935 }
    },
    {
      title: 'Clean Code',
      author: 'Robert C. Martin',
      authorId: a3.insertedId,
      year: 2008,
      genre: ['Programming', 'Software Engineering'],
      price: 29.99,
      stock: 5,
      isbn: '9780132350884',
      rating: 4.6,
      pages: 464,
      availability: true,
      publisher: { name: 'Prentice Hall', country: 'United States', founded: 1913 }
    }
  ]);

  console.log('Seeded books collection');
  await client.close();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
