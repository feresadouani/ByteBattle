const { MongoClient } = require('mongodb');

async function testConnection() {
    const url = process.env.DATABASE_URL || 'mongodb://localhost:27017';
    const client = new MongoClient(url);

    try {
        console.log(`Connecting to MongoDB at ${url}...`);
        await client.connect();
        console.log('Connected successfully to server');
        const db = client.db('LeagueOfCodes');
        console.log(`Database name: ${db.databaseName}`);
        await client.close();
    } catch (err) {
        console.error('Connection failed:', err.message);
    }
}

testConnection();
