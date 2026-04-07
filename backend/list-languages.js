const { MongoClient } = require('mongodb');

async function listLanguages() {
    const url = 'mongodb://localhost:27017';
    const client = new MongoClient(url);
    const dbName = 'LeagueOfCodes';

    try {
        await client.connect();
        const db = client.db(dbName);
        const languages = await db.collection('language').find({}).toArray();
        console.log('--- Languages in Database ---');
        console.log(JSON.stringify(languages, null, 2));
    } catch (err) {
        console.error('Error listing languages:', err.message);
    } finally {
        await client.close();
    }
}

listLanguages();
