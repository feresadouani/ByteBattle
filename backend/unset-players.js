const { MongoClient } = require('mongodb');

async function unsetPlayers() {
  const client = new MongoClient('mongodb://localhost:27017');
  try {
    await client.connect();
    const db = client.db('LeagueOfCodes');
    const result = await db.collection('matches').updateMany({}, { $unset: { players: "" } });
    console.log('Unset `players` on', result.modifiedCount, 'documents');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.close();
  }
}

unsetPlayers();
