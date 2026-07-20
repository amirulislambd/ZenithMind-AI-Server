const { MongoClient } = require('mongodb');
require('dotenv').config();
(async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  console.log('uri present', !!uri);
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db('zenith-mind');
    for (const name of ['session','user','chats']) {
      const c = db.collection(name);
      const count = await c.countDocuments();
      console.log(name, count);
      if (count) {
        const doc = await c.findOne({});
        console.log(JSON.stringify(doc).slice(0, 1800));
      }
    }
  } catch (err) {
    console.error(err);
  } finally {
    await client.close();
  }
})();
