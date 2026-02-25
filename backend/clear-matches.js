const { MongoClient } = require('mongodb');

async function clearMatches() {
  const client = new MongoClient('mongodb://localhost:27017');
  try {
    await client.connect();
    const db = client.db('LeagueOfCodes');
    const result = await db.collection('matches').deleteMany({});
    console.log('✓ Deleted', result.deletedCount, 'old match documents');
  } catch (err) {
    console.error('✗ Error:', err.message);
  } finally {
    await client.close();
  }
}

clearMatches();
