const { MongoClient } = require('mongodb');

async function checkMatches() {
  const client = new MongoClient('mongodb://localhost:27017');
  try {
    await client.connect();
    const db = client.db('LeagueOfCodes');
    const count = await db.collection('matches').countDocuments();
    console.log('Total matches:', count);
   
    if (count > 0) {
      const sample = await db.collection('matches').findOne({});
      console.log('Sample match:', JSON.stringify(sample, null, 2));
      
      const result = await db.collection('matches').deleteMany({});
      console.log('Deleted', result.deletedCount, 'documents');
    }
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.close();
  }
}

checkMatches();
