const { MongoClient } = require('mongodb');

async function listStages() {
    const url = 'mongodb://localhost:27017';
    const client = new MongoClient(url);
    const dbName = 'LeagueOfCodes';

    try {
        await client.connect();
        const db = client.db(dbName);
        const stages = await db.collection('solo_stage').find({}).toArray();
        console.log('--- Solo Stages in Database ---');
        console.log(JSON.stringify(stages, null, 2));
    } catch (err) {
        console.error('Error listing stages:', err.message);
    } finally {
        await client.close();
    }
}

listStages();
