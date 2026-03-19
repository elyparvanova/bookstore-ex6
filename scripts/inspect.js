const { MongoClient } = require('mongodb');

const MONGO_URL = 'mongodb://localhost:27017';
const DB_NAME = 'bookstore';

(async function() {
  const client = new MongoClient(MONGO_URL);
  try {
    await client.connect();
    const col = client.db(DB_NAME).collection('books');
    const count = await col.countDocuments();
    console.log('COUNT:', count);
    const docs = await col.find({}).limit(10).toArray();
    console.log('SAMPLE:');
    docs.forEach(d => console.log(JSON.stringify(d)));
    const authors = client.db(DB_NAME).collection('authors');
    const ac = await authors.countDocuments();
    console.log('AUTHORS COUNT:', ac);
    const as = await authors.find({}).limit(10).toArray();
    console.log('AUTHORS SAMPLE:');
    as.forEach(a => console.log(JSON.stringify(a)));
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
})();
