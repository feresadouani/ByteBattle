import { Injectable } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { CodeRunnerService } from '../code-runner/code-runner.service';

const GEMINI_MODEL = 'gemini-2.5-flash';

@Injectable()
export class SoloStageAiService {
  private readonly gemini = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    : null;

  constructor(private readonly codeRunner: CodeRunnerService) {}

  async evaluateAndCoach(params: {
    title: string;
    problemStatement: string;
    testCases: Array<{ input: string; expectedOutput: string }>;
    language: string;
    solution: string;
  }): Promise<{ isCorrect: boolean; accuracy: number; feedback: string }> {
    if (this.gemini) {
      try {
        const result = await this.evaluateWithGemini(params);
        if (result) return result;
      } catch (err) {
        console.warn('[SoloStageAiService] Gemini error, using fallback:', (err as Error).message);
      }
    }
    return this.fallback(params);
  }

  private async evaluateWithGemini(params: {
    title: string;
    problemStatement: string;
    testCases: Array<{ input: string; expectedOutput: string }>;
    language: string;
    solution: string;
  }): Promise<{ isCorrect: boolean; accuracy: number; feedback: string } | null> {
    const prompt = `You are a strict coding competition judge AND a helpful coach.

Task:
1) Evaluate the user's solution against the test cases.
2) Give concise advice based on their code to make it simpler, clearer, and better.

Rules:
- Do NOT output code.
- Do NOT reveal a full solution.
- Keep feedback simple and actionable (max 5 short bullet points).
- If wrong: point out likely bug/edge case/output format issue and a direction to fix.
- If correct: suggest simplification, readability improvements, and any obvious optimization.

Return ONLY valid JSON (no markdown, no extra text):
{"isCorrect": true|false, "accuracy": 0-100, "feedback": "string"}

Challenge title: ${params.title}
Language: ${params.language}

Problem:
${params.problemStatement}

Test cases (input -> expectedOutput):
${JSON.stringify(params.testCases || [], null, 2)}

User solution:
${params.solution}`;

    const response = await this.gemini!.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });
    const text = response?.text?.trim();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text) as { isCorrect: boolean; accuracy: number; feedback: string };
      if (typeof parsed?.isCorrect !== 'boolean') return null;
      const accuracy = typeof parsed.accuracy === 'number' ? Math.min(100, Math.max(0, parsed.accuracy)) : 0;
      const feedback = typeof parsed.feedback === 'string' ? parsed.feedback.trim() : '';
      return { isCorrect: parsed.isCorrect, accuracy, feedback: feedback || 'Review your logic and output format.' };
    } catch {
      return null;
    }
  }

  private async fallback(params: {
    title: string;
    problemStatement: string;
    testCases: Array<{ input: string; expectedOutput: string }>;
    language: string;
    solution: string;
  }) {
    const supported = ['javascript', 'js', 'node', 'python', 'py'];
    const language = String(params.language || 'javascript').toLowerCase();

    if (supported.includes(language) && params.testCases.length > 0) {
      const results = await Promise.all(
        params.testCases.map(async (tc) => {
          const runResult = await this.codeRunner.run(language, params.solution, tc.input);
          const actual = String(runResult.stdout || '').replace(/\r\n/g, '\n').trim();
          const expected = String(tc.expectedOutput || '').replace(/\r\n/g, '\n').trim();
          const passed = runResult.error == null && runResult.exitCode === 0 && actual === expected;
          return {
            passed,
            error: runResult.error,
            exitCode: runResult.exitCode,
            expected,
            actual,
            input: tc.input,
          };
        }),
      );

      const passedCount = results.filter((r) => r.passed).length;
      const total = results.length;
      const accuracy = total > 0 ? Math.round((passedCount / total) * 100) : 0;
      const isCorrect = total > 0 && passedCount === total;
      const firstFailure = results.find((r) => !r.passed);
      const feedback = isCorrect
        ? 'All test cases passed. Great job!'
        : firstFailure?.error
          ? `Your code failed on one or more test cases. Error: ${firstFailure.error}`
          : `Your output did not match the expected value for input ${JSON.stringify(firstFailure?.input)}. Expected ${JSON.stringify(firstFailure?.expected)} but got ${JSON.stringify(firstFailure?.actual)}.`;

      return { isCorrect, accuracy, feedback };
    }

    let passed = 0;
    for (const tc of params.testCases || []) {
      const expected = (tc.expectedOutput || '').toLowerCase().trim();
      if (expected && params.solution.toLowerCase().includes(expected)) passed++;
    }
    const total = (params.testCases || []).length;
    const accuracy = total > 0 ? (passed / total) * 100 : 0;
    const isCorrect = accuracy >= 80;
    const feedback = isCorrect
      ? 'Good job. Try simplifying variable names and removing unnecessary steps.'
      : 'Some cases likely fail. Check edge cases and output formatting, then retest.';
    return { isCorrect, accuracy, feedback };
  }
}

