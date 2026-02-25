const { MongoClient } = require('mongodb');

async function checkDB() {
  const client = new MongoClient('mongodb://localhost:27017');
  try {
    await client.connect();
    const db = client.db('LeagueOfCodes');
    const collections = await db.listCollections().toArray();
    console.log('Collections in LeagueOfCodes:', collections.map(c => c.name));
 
    // Try to delete from matches
    const result = await db.collection('matches').deleteMany({});
    console.log('Deleted', result.deletedCount, 'documents from matches');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.close();
  }
}

checkDB();
