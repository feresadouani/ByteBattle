const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');

async function start() {
    console.log('Starting MongoDB Memory Server...');
    const mongod = await MongoMemoryServer.create({
        instance: {
            port: 27017,
            dbName: 'LeagueOfCodes'
        }
    });

    const uri = mongod.getUri() + 'LeagueOfCodes';
    console.log(`MongoDB Memory Server started at: ${uri}`);

    console.log('Testing connection...');
    const test = spawn('node', ['test-mongo.js'], {
        stdio: 'inherit',
        env: {
            ...process.env,
            DATABASE_URL: uri
        }
    });

    await new Promise((resolve) => {
        test.on('exit', (code) => {
            console.log(`Test exited with code ${code}`);
            resolve(code);
        });
    });

    console.log('Starting backend...');
    const backend = spawn('node', ['dist/main.js'], {
        stdio: 'inherit',
        env: {
            ...process.env,
            DATABASE_URL: uri
        }
    });

    backend.on('exit', async (code) => {
        console.log(`Backend exited with code ${code}`);
        await mongod.stop();
        process.exit(code);
    });

    process.on('SIGINT', async () => {
        await mongod.stop();
        process.exit(0);
    });
}

start().catch(err => {
    console.error('Failed to start:', err);
    process.exit(1);
});
