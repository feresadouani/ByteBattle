import { Injectable } from '@nestjs/common';
import { Difficulty } from '../competition/competition.entity';
import { GoogleGenAI } from '@google/genai';

const GEMINI_MODEL = 'gemini-2.5-flash';
const OPENROUTER_SUPPORT_TRIAGE_MODEL = 'google/gemma-4-31b-it:free';

export interface GeneratedProblem {
    name: string;
    problemStatement: string;
    testCases: Array<{ input: string; expectedOutput: string }>;
}

@Injectable()
export class AiService {
    private readonly gemini = process.env.GEMINI_API_KEY
        ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
        : null;
    private readonly supportTriageOpenRouterApiKey = (process.env.OPENROUTER_SUPPORT_TRIAGE_API_KEY ?? '').trim();
    private readonly supportTriageOpenRouterModel =
        process.env.OPENROUTER_SUPPORT_TRIAGE_MODEL?.trim() || OPENROUTER_SUPPORT_TRIAGE_MODEL;

    private readonly fallbackProblems: Array<{
        difficulty: Difficulty;
        languages: string[];
        statement: string;
        testCases: Array<{ input: string; expectedOutput: string }>;
    }> = [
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

    async generateProblem(language: string, difficulty: Difficulty): Promise<GeneratedProblem> {
        if (this.gemini) {
            try {
                const result = await this.callGemini(language, difficulty);
                if (result) return result;
            } catch (err) {
                console.warn('[AiService] Gemini API error, using fallback:', (err as Error).message);
            }
        }

        return this.getFallbackProblem(language, difficulty);
    }

    private async callGemini(language: string, difficulty: string): Promise<GeneratedProblem | null> {
        const prompt = `You are a coding challenge generator. Generate exactly ONE coding challenge for the following:
- Programming language: ${language}
- Difficulty: ${difficulty}

Reply with ONLY a valid JSON object (no markdown, no code block, no explanation), with this exact structure:
{"name":"Short challenge title","problemStatement":"Clear problem description: what the function should do, input/output format.","testCases":[{"input":"example input as string","expectedOutput":"expected output as string"},{"input":"second example","expectedOutput":"expected output"}]}

Rules:
- name: short title (e.g. "Array Sum", "Palindrome Check")
- problemStatement: full description, one or two paragraphs
- testCases: array of 2 to 4 objects, each with "input" and "expectedOutput" as strings
- Use examples appropriate for ${language} (e.g. for JavaScript use "[]" for arrays, for Python use "[1,2,3]")
Reply only with the JSON object.`;

        const response = await this.gemini!.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
        });

        const text = response?.text?.trim();
        if (!text) return null;

        const parsed = this.parseJsonFromResponse(text);
        if (!parsed || !parsed.problemStatement || !Array.isArray(parsed.testCases)) return null;

        return {
            name: parsed.name && typeof parsed.name === 'string' ? parsed.name : `AI: ${difficulty} challenge in ${language}`,
            problemStatement: String(parsed.problemStatement),
            testCases: parsed.testCases
                .filter((tc: unknown) => tc && typeof tc === 'object' && 'input' in tc && 'expectedOutput' in tc)
                .map((tc: { input: string; expectedOutput: string }) => ({
                    input: String(tc.input),
                    expectedOutput: String(tc.expectedOutput),
                })),
        };
    }


    private parseJsonFromResponse(text: string): Partial<GeneratedProblem> | null {
        try {
            let raw = text.trim();
            const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
            if (jsonMatch) raw = jsonMatch[1].trim();
            return JSON.parse(raw) as Partial<GeneratedProblem>;
        } catch {
            return null;
        }
    }

    private getFallbackProblem(language: string, difficulty: Difficulty): GeneratedProblem {
        const filtered = this.fallbackProblems.filter(
            (p) => p.difficulty === difficulty && p.languages.includes(language.toLowerCase()),
        );
        const template = filtered[Math.floor(Math.random() * filtered.length)] || this.fallbackProblems[0];
        return {
            name: `AI generated: ${difficulty} challenge in ${language}`,
            problemStatement: template.statement,
            testCases: template.testCases,
        };
    }

    async evaluateProject(
        problemStatement: string,
        gradingCriteria: any[],
        solution: string,
        language: string = 'javascript',
    ): Promise<{ criteriaScores: Record<string, number>; technicalReport: string }> {
        if (!this.gemini) {
            // Fallback for project evaluation
            const criteriaScores: Record<string, number> = {};
            gradingCriteria.forEach(c => criteriaScores[c.name] = 75); // Neutral fallback
            return {
                criteriaScores,
                technicalReport: "AI evaluation unavailable. Manual review recommended.",
            };
        }

        const criteriaStr = gradingCriteria.map(c => `${c.name} (Weight: ${c.weight}%)`).join(', ');
        const prompt = `You are a Technical Auditor for a coding Hackathon. Evaluate the following project submission.

Problem Statement:
${problemStatement}

Grading Criteria:
${criteriaStr}

Submission (${language}):
\`\`\`
${solution}
\`\`\`

Evaluate the submission strictly against the criteria. 
Reply with ONLY a valid JSON object:
{
  "criteriaScores": { "Criterion Name": score_0_to_100 },
  "technicalReport": "Detailed technical analysis (2-4 sentences) highlighting strengths and weaknesses."
}

Rules:
- Be objective and critical.
- Ensure every criterion from the list is scored.
- Provide a clear, professional technical report.`;

        try {
            const response = await this.gemini.models.generateContent({
                model: GEMINI_MODEL,
                contents: prompt,
            });
            const text = response?.text?.trim();
            if (!text) throw new Error('Empty response');

            const parsed = this.parseJsonFromResponse(text) as any;
            if (!parsed || !parsed.criteriaScores) throw new Error('Invalid JSON structure');

            return {
                criteriaScores: parsed.criteriaScores,
                technicalReport: parsed.technicalReport || "Technical analysis complete.",
            };
        } catch (err) {
            console.warn('[AiService] Gemini project evaluation error:', (err as Error).message);
            const criteriaScores: Record<string, number> = {};
            gradingCriteria.forEach(c => criteriaScores[c.name] = 50);
            return {
                criteriaScores,
                technicalReport: "Error during AI evaluation. Defaulting to baseline scores.",
            };
        }
    }

    async evaluateSolution(
        problemStatement: string,
        testCases: any[],
        solution: string,
        language: string = 'javascript',
    ): Promise<{ isCorrect: boolean; accuracy: number; feedback: string }> {
        if (this.gemini) {
            try {
                const result = await this.evaluateWithGemini(problemStatement, testCases, solution, language);
                if (result) return result;
            } catch (err) {
                console.warn('[AiService] Gemini evaluation error, using fallback:', (err as Error).message);
            }
        }

        return this.evaluateFallback(problemStatement, testCases, solution);
    }

    private async evaluateWithGemini(
        problemStatement: string,
        testCases: any[],
        solution: string,
        language: string,
    ): Promise<{ isCorrect: boolean; accuracy: number; feedback: string } | null> {
        const testCasesStr = JSON.stringify(testCases, null, 2);
        const prompt = `You are a strict coding challenge corrector. Given the problem, test cases, and the student's solution (in ${language}), evaluate the solution.

Problem:
${problemStatement}

Test cases (input → expectedOutput):
${testCasesStr}

Student's solution (${language}):
\`\`\`
${solution}
\`\`\`

Reply with ONLY a valid JSON object (no markdown, no code block, no other text):
{"isCorrect": true or false, "accuracy": number 0-100, "feedback": "string"}

Rules:
- isCorrect: true only if the solution would pass all test cases (logic and output format).
- accuracy: percentage of test cases that would pass (0-100).
- feedback: 1-3 short sentences. If correct: praise and mention what they did well. If wrong: explain what is wrong (e.g. wrong logic, edge case, output format) and how to fix it, without giving the full solution. Be clear and educational.`;

        const response = await this.gemini!.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
        });

        const text = response?.text?.trim();
        if (!text) return null;

        const parsed = this.parseJsonFromResponse(text) as Partial<{ isCorrect: boolean; accuracy: number; feedback: string }> | null;
        if (!parsed || typeof parsed.isCorrect !== 'boolean') return null;

        const accuracy = typeof parsed.accuracy === 'number' ? Math.min(100, Math.max(0, parsed.accuracy)) : 0;
        const feedback =
            typeof parsed.feedback === 'string' && parsed.feedback.trim()
                ? parsed.feedback.trim()
                : parsed.isCorrect
                    ? 'Your solution looks correct. Well done!'
                    : 'Review the problem and test cases; adjust your logic or output format.';

        return {
            isCorrect: parsed.isCorrect,
            accuracy,
            feedback,
        };
    }

    private evaluateFallback(
        problemStatement: string,
        testCases: any[],
        solution: string,
    ): { isCorrect: boolean; accuracy: number; feedback: string } {
        let passed = 0;
        for (const tc of testCases) {
            const expected = (tc.expectedOutput || '').toLowerCase().trim();
            if (expected && solution.toLowerCase().includes(expected)) passed++;
        }
        const accuracy = testCases.length > 0 ? (passed / testCases.length) * 100 : 0;
        const isCorrect = accuracy >= 80;
        const positiveFeedback = [
            "Your solution appears to match the expected outputs. Well done!",
            "Good job! Double-check edge cases if any test failed.",
        ];
        const negativeFeedback = [
            "Some test cases did not pass. Check your logic and the expected output format.",
            "Review the problem: ensure your function returns exactly what is required.",
        ];
        const feedback = isCorrect
            ? positiveFeedback[Math.floor(Math.random() * positiveFeedback.length)]
            : negativeFeedback[Math.floor(Math.random() * negativeFeedback.length)];
        return { isCorrect, accuracy, feedback };
    }

    /**
     * Get a short hint to help the user solve the challenge (no full solution).
     */
    async getHint(
        problemStatement: string,
        testCases: any[],
        language: string,
        currentSolution?: string,
    ): Promise<string> {
        if (this.gemini) {
            try {
                const hint = await this.getHintWithGemini(problemStatement, testCases, language, currentSolution);
                if (hint) return hint;
            } catch (err) {
                console.warn('[AiService] Gemini hint error, using fallback:', (err as Error).message);
            }
        }
        return 'Try breaking the problem into smaller steps. Check the expected output format and edge cases (empty input, single element).';
    }

    private async getHintWithGemini(
        problemStatement: string,
        testCases: any[],
        language: string,
        currentSolution?: string,
    ): Promise<string | null> {
        const testCasesStr = JSON.stringify(testCases, null, 2);
        const solutionPart = currentSolution?.trim()
            ? `Current attempt (do not give the full solution, only a nudge):\n\`\`\`\n${currentSolution}\n\`\`\`\n`
            : '';
        const prompt = `You are a helpful coding coach. Give ONE short hint to help the student solve this challenge. Do NOT give the full solution or complete code.

Problem (${language}):
${problemStatement}

Test cases:
${testCasesStr}
${solutionPart}

Reply with only 1-2 sentences: a hint that points in the right direction (e.g. which concept to use, what to check, one step to try). No code. No full answer.`;

        const response = await this.gemini!.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
        });

        const text = response?.text?.trim();
        return text || null;
    }

    /**
     * BATTLE 1v1 rules:
     * - If exactly one solution is fully correct → that player wins.
     * - If both are correct → earliest submission wins (speed).
     * - If both are incorrect → higher accuracy (score %) wins; tie-break: earlier submission.
     * Legacy scores without isCorrect: treat as correct when accuracy ≥ 99.5%.
     */
    async determineWinner(competition: any): Promise<{ winnerId: string | null; verdict: string }> {
        const scores = competition.scores as Array<{
            userId: string;
            score: number;
            submittedAt?: Date | string;
            isCorrect?: boolean;
        }>;
        if (scores.length < 2) return { winnerId: null, verdict: 'Waiting for the final duel to conclude...' };

        const [p1, p2] = scores;

        const fullyCorrect = (s: typeof p1): boolean => {
            if (typeof s.isCorrect === 'boolean') return s.isCorrect;
            return s.score >= 99.5;
        };

        const submitTime = (s: typeof p1): number => {
            if (!s.submittedAt) return 0;
            const t = new Date(s.submittedAt).getTime();
            return Number.isFinite(t) ? t : 0;
        };

        const c1 = fullyCorrect(p1);
        const c2 = fullyCorrect(p2);
        let winnerId: string | null = null;
        let verdict = '';

        if (c1 && !c2) {
            winnerId = p1.userId;
            verdict = `🏆 <@${p1.userId}> wins — full solution. Opponent did not pass all tests.`;
        } else if (c2 && !c1) {
            winnerId = p2.userId;
            verdict = `🏆 <@${p2.userId}> wins — full solution. Opponent did not pass all tests.`;
        } else if (c1 && c2) {
            const t1 = submitTime(p1);
            const t2 = submitTime(p2);
            if (t1 < t2) {
                winnerId = p1.userId;
                verdict = `⚖️ Both solutions are correct. <@${p1.userId}> submitted first and wins.`;
            } else if (t2 < t1) {
                winnerId = p2.userId;
                verdict = `⚖️ Both solutions are correct. <@${p2.userId}> submitted first and wins.`;
            } else {
                verdict = '🤝 Both solutions are correct and submitted at the same time — draw.';
            }
        } else {
            if (p1.score > p2.score) {
                winnerId = p1.userId;
                verdict = `🏆 Neither passed all tests. <@${p1.userId}> wins with higher accuracy (${p1.score.toFixed(1)}% vs ${p2.score.toFixed(1)}%).`;
            } else if (p2.score > p1.score) {
                winnerId = p2.userId;
                verdict = `🏆 Neither passed all tests. <@${p2.userId}> wins with higher accuracy (${p2.score.toFixed(1)}% vs ${p1.score.toFixed(1)}%).`;
            } else {
                const t1 = submitTime(p1);
                const t2 = submitTime(p2);
                if (t1 < t2) {
                    winnerId = p1.userId;
                    verdict = `⚖️ Same accuracy (${p1.score.toFixed(1)}%). <@${p1.userId}> was faster and wins.`;
                } else if (t2 < t1) {
                    winnerId = p2.userId;
                    verdict = `⚖️ Same accuracy (${p1.score.toFixed(1)}%). <@${p2.userId}> was faster and wins.`;
                } else {
                    verdict = `🤝 Same accuracy and submit time — draw.`;
                }
            }
        }

        return { winnerId, verdict };
    }

    /**
     * Triage a support ticket: classify category and suggest an admin reply.
     */
    async triageTicket(
        subject: string,
        messages: Array<{ senderRole: 'USER' | 'ADMIN'; senderName: string; message: string }>,
    ): Promise<{ category: string; suggestedReply: string }> {
        if (this.gemini) {
            try {
                const result = await this.triageWithGemini(subject, messages);
                if (result) return result;
            } catch (err) {
                console.warn('[AiService] Gemini triage error, using fallback:', (err as Error).message);
            }
        }

        try {
            const result = await this.triageWithOpenRouter(subject, messages);
            if (result) return result;
        } catch (err) {
            console.warn('[AiService] OpenRouter triage error, using fallback:', (err as Error).message);
        }

        return this.triageFallback(subject, messages);
    }

    private buildConversationContext(messages: Array<{ senderRole: 'USER' | 'ADMIN'; senderName: string; message: string }>): string {
        if (!Array.isArray(messages) || messages.length === 0) return '';
        return messages
            .map((msg) => `[${msg.senderRole === 'ADMIN' ? 'Admin' : 'User'} - ${msg.senderName}]: ${msg.message}`)
            .join('\n\n');
    }

    private async triageWithGemini(
        subject: string,
        messages: Array<{ senderRole: 'USER' | 'ADMIN'; senderName: string; message: string }>,
    ): Promise<{ category: string; suggestedReply: string } | null> {
        const conversationContext = this.buildConversationContext(messages);
        const prompt = `You are a support triage assistant for a coding education platform called "League of Code".
A user submitted the following support ticket:

Subject: ${subject}

Conversation:
${conversationContext}

Your tasks:
1. Classify the ticket into EXACTLY ONE of these categories: "Bug", "Feature Request", "Question", "Other"
2. Write a professional, friendly suggested reply for the admin to send to the user (2-4 sentences). Address the user directly, acknowledge their issue, and offer a helpful next step.

Reply with ONLY a valid JSON object (no markdown, no code block):
{"category":"Bug|Feature Request|Question|Other","suggestedReply":"Your suggested reply here."}`;

        const response = await this.gemini!.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt,
        });

        const text = response?.text?.trim();
        if (!text) return null;

        const parsed = this.parseJsonFromResponse(text) as Partial<{ category: string; suggestedReply: string }> | null;
        if (!parsed || !parsed.category || !parsed.suggestedReply) return null;

        const validCategories = ['Bug', 'Feature Request', 'Question', 'Other'];
        const category = validCategories.includes(parsed.category) ? parsed.category : 'Other';

        return {
            category,
            suggestedReply: String(parsed.suggestedReply).trim(),
        };
    }

    private async triageWithOpenRouter(
        subject: string,
        messages: Array<{ senderRole: 'USER' | 'ADMIN'; senderName: string; message: string }>,
    ): Promise<{ category: string; suggestedReply: string } | null> {
        if (!this.supportTriageOpenRouterApiKey) return null;

        const conversationContext = this.buildConversationContext(messages);
        const prompt = `You are a support triage assistant for a coding education platform called "League of Code".
A user submitted the following support ticket:

Subject: ${subject}

Conversation:
${conversationContext}

Your tasks:
1. Classify the ticket into EXACTLY ONE of these categories: "Bug", "Feature Request", "Question", "Other"
2. Write a professional, friendly suggested reply for the admin to send to the user (2-4 sentences). Address the user directly, acknowledge their issue, and offer a helpful next step.

Reply with ONLY a valid JSON object (no markdown, no code block):
{"category":"Bug|Feature Request|Question|Other","suggestedReply":"Your suggested reply here."}`;

        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${this.supportTriageOpenRouterApiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': process.env.OPENROUTER_HTTP_REFERER?.trim() || 'http://localhost',
                'X-Title': 'League of Code',
            },
            body: JSON.stringify({
                model: this.supportTriageOpenRouterModel,
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.2,
            }),
        });

        const raw = await response.text();
        if (!response.ok) {
            throw new Error(`OpenRouter request failed with ${response.status}: ${raw.slice(0, 200)}`);
        }

        let data: any;
        try {
            data = JSON.parse(raw);
        } catch {
            throw new Error('OpenRouter returned invalid JSON');
        }

        const content = data?.choices?.[0]?.message?.content;
        const text = typeof content === 'string'
            ? content.trim()
            : Array.isArray(content)
                ? content.map((part: { text?: string }) => part?.text ?? '').join('').trim()
                : '';

        if (!text) return null;

        const parsed = this.parseJsonFromResponse(text) as Partial<{ category: string; suggestedReply: string }> | null;
        if (!parsed || !parsed.category || !parsed.suggestedReply) return null;

        const validCategories = ['Bug', 'Feature Request', 'Question', 'Other'];
        const category = validCategories.includes(parsed.category) ? parsed.category : 'Other';

        return {
            category,
            suggestedReply: String(parsed.suggestedReply).trim(),
        };
    }

    private triageFallback(subject: string, messages: Array<{ senderRole: 'USER' | 'ADMIN'; senderName: string; message: string }>): { category: string; suggestedReply: string } {
        const lower = subject.toLowerCase();
        let category = 'Other';
        if (lower.includes('bug') || lower.includes('error') || lower.includes('crash') || lower.includes('broken') || lower.includes('fail')) {
            category = 'Bug';
        } else if (lower.includes('feature') || lower.includes('request') || lower.includes('suggestion') || lower.includes('add') || lower.includes('improve')) {
            category = 'Feature Request';
        } else if (lower.includes('how') || lower.includes('what') || lower.includes('why') || lower.includes('when') || lower.includes('?')) {
            category = 'Question';
        }

        const replies: Record<string, string> = {
            Bug: 'Thank you for reporting this issue. We have received your report and our team will investigate it shortly. We will keep you updated on the progress.',
            'Feature Request': 'Thank you for your suggestion! We appreciate your feedback and will consider this for a future update. Stay tuned for our upcoming releases.',
            Question: 'Thank you for reaching out! We will look into your question and get back to you with a detailed answer as soon as possible.',
            Other: 'Thank you for contacting us. We have received your message and a member of our team will respond to you shortly.',
        };

        return {
            category,
            suggestedReply: replies[category],
        };
    }
}
