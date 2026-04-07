const { MongoClient, ObjectId } = require('mongodb');

async function seed() {
    const url = 'mongodb://localhost:27017';
    const client = new MongoClient(url);
    const dbName = 'LeagueOfCodes';

    try {
        await client.connect();
        const db = client.db(dbName);

        // 1. Seed Languages
        const languages = [
            { name: 'javascript', displayName: 'JavaScript', isActive: true, createdAt: new Date() },
            { name: 'python', displayName: 'Python', isActive: true, createdAt: new Date() },
            { name: 'java', displayName: 'Java', isActive: true, createdAt: new Date() },
            { name: 'cpp', displayName: 'C++', isActive: true, createdAt: new Date() },
            { name: 'php', displayName: 'PHP', isActive: true, createdAt: new Date() },
            { name: 'csharp', displayName: 'C#', isActive: true, createdAt: new Date() },
            { name: 'go', displayName: 'Go', isActive: true, createdAt: new Date() },
            { name: 'rust', displayName: 'Rust', isActive: true, createdAt: new Date() },
        ];

        for (const lang of languages) {
            await db.collection('language').updateOne(
                { name: lang.name },
                { $set: lang },
                { upsert: true }
            );
        }
        console.log('Languages seeded successfully.');

        // 2. Seed Solo Stages
        const stages = [
            {
                title: 'Hello World',
                description: 'The classic first step in any language.',
                difficulty: 'EASY',
                language: 'javascript',
                timeLimit: 10,
                orderIndex: 1,
                problemStatement: 'Write a function that returns the string "Hello, World!".',
                testCases: [{ input: '', expectedOutput: 'Hello, World!' }],
                starterCode: 'function hello() {\n  // your code here\n}',
                createdAt: new Date()
            },
            {
                title: 'Sum of Two',
                description: 'A simple addition task.',
                difficulty: 'EASY',
                language: 'javascript',
                timeLimit: 10,
                orderIndex: 2,
                problemStatement: 'Write a function that takes two numbers and returns their sum.',
                testCases: [
                    { input: '1, 2', expectedOutput: '3' },
                    { input: '10, 20', expectedOutput: '30' }
                ],
                starterCode: 'function sum(a, b) {\n  // your code here\n}',
                createdAt: new Date()
            },
            {
                title: 'Python Basics',
                description: 'Start your Python journey.',
                difficulty: 'EASY',
                language: 'python',
                timeLimit: 10,
                orderIndex: 1,
                problemStatement: 'Write a function that returns the square of a number.',
                testCases: [
                    { input: '2', expectedOutput: '4' },
                    { input: '5', expectedOutput: '25' }
                ],
                starterCode: 'def square(n):\n    # your code here\n    pass',
                createdAt: new Date()
            }
        ];

        for (const stage of stages) {
            await db.collection('solo_stage').updateOne(
                { title: stage.title, language: stage.language },
                { $set: stage },
                { upsert: true }
            );
        }
        console.log('Solo stages seeded successfully.');

    } catch (err) {
        console.error('Error seeding database:', err.message);
    } finally {
        await client.close();
    }
}

seed();
