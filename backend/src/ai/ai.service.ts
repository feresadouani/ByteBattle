import { Injectable } from '@nestjs/common';
import { Difficulty } from '../competition/competition.entity';

@Injectable()
export class AiService {
    private readonly problems = [
        {
            difficulty: Difficulty.EASY,
            languages: ['javascript', 'python', 'java', 'cpp'],
            statement: 'Write a function that returns the sum of all elements in an array.',
            testCases: [
                { input: '[1, 2, 3]', expectedOutput: '6' },
                { input: '[-1, 0, 1]', expectedOutput: '0' },
            ],
        },
        {
            difficulty: Difficulty.MEDIUM,
            languages: ['javascript', 'python'],
            statement: 'Implement a function that checks if a string is a palindrome, ignoring spaces and capitalization.',
            testCases: [
                { input: '"A man a plan a canal Panama"', expectedOutput: 'true' },
                { input: '"hello"', expectedOutput: 'false' },
            ],
        },
        {
            difficulty: Difficulty.HARD,
            languages: ['javascript', 'python'],
            statement: 'Write an algorithm to find the longest substring without repeating characters.',
            testCases: [
                { input: '"abcabcbb"', expectedOutput: '3' },
                { input: '"bbbbb"', expectedOutput: '1' },
            ],
        },
    ];

    async generateProblem(language: string, difficulty: Difficulty) {
        // Simulate AI generation by selecting a relevant template
        const filtered = this.problems.filter(p => p.difficulty === difficulty && p.languages.includes(language));
        const template = filtered[Math.floor(Math.random() * filtered.length)] || this.problems[0];

        return {
            name: `AI generated: ${difficulty} challenge in ${language}`,
            problemStatement: template.statement,
            testCases: template.testCases,
        };
    }

    async evaluateSolution(problemStatement: string, testCases: any[], solution: string) {
        let passed = 0;
        for (const tc of testCases) {
            const expected = tc.expectedOutput.toLowerCase().trim();
            if (solution.toLowerCase().includes(expected)) {
                passed++;
            }
        }

        const accuracy = testCases.length > 0 ? (passed / testCases.length) * 100 : 0;
        const isCorrect = accuracy >= 80;

        const positiveFeedback = [
            "Pure brilliance! Your code reads like poetry.",
            "Efficient, clean, and correct. You're a natural!",
            "Impressive logic! The bits and bytes dance to your tune.",
            "That's some high-quality engineering right there."
        ];

        const negativeFeedback = [
            "Close, but the logic has a slight wobble.",
            "Your code is a diamond in the rough — just needs a bit more polishing.",
            "Logic is a journey, and you're almost at the destination!",
            "Not quite there, but I see the spark of a great solution."
        ];

        const feedback = isCorrect
            ? positiveFeedback[Math.floor(Math.random() * positiveFeedback.length)]
            : negativeFeedback[Math.floor(Math.random() * negativeFeedback.length)];

        return {
            isCorrect,
            accuracy,
            feedback,
        };
    }

    async determineWinner(competition: any): Promise<{ winnerId: string | null; verdict: string }> {
        const scores = competition.scores;
        if (scores.length < 2) return { winnerId: null, verdict: "Waiting for the final duel to conclude..." };

        const p1 = scores[0];
        const p2 = scores[1];

        let winnerId = null;
        let verdict = "";

        if (p1.score > p2.score) {
            winnerId = p1.userId;
            verdict = `🏆 Victory belongs to <@${p1.userId}>! With an accuracy of ${p1.score}%, they outshone the competition. The logic was sharper, the execution more precise.`;
        } else if (p2.score > p1.score) {
            winnerId = p2.userId;
            verdict = `🏆 Victory belongs to <@${p2.userId}>! A staggering display of skill with ${p2.score}% accuracy. Truly a masterpiece in code.`;
        } else {
            // Tie-break by submission time
            if (p1.submittedAt < p2.submittedAt) {
                winnerId = p1.userId;
                verdict = `⚖️ It was a neck-and-neck race, but <@${p1.userId}> was faster to the draw! Even though both logic streams were equally powerful, speed determined the champion.`;
            } else if (p2.submittedAt < p1.submittedAt) {
                winnerId = p2.userId;
                verdict = `⚖️ A legendary tie in logic! However, <@${p2.userId}> crossed the finish line first. Speed is a feature, and they demonstrated it perfectly.`;
            } else {
                verdict = "🤝 An absolute stalemate! Two minds thinking in perfect synchronization. This round is a draw.";
            }
        }

        return { winnerId, verdict };
    }
}


