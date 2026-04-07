import {
  Injectable,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GoogleGenAI } from '@google/genai';
import { ObjectId } from 'mongodb';
import { Quiz, QuizQuestion } from './quiz.entity';
import { QuizResult, QuizAnswer } from './quiz-result.entity';
import { BADGE_KEYS, BadgeService } from '../badge/badge.service';

const GEMINI_MODEL = 'gemini-2.5-flash';
const QUIZ_REUSE_WINDOW_MS = 24 * 60 * 60 * 1000; // 24h

@Injectable()
export class AiQuizService {
  private readonly gemini = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
    : null;

  constructor(
    @InjectRepository(Quiz)
    private quizRepository: Repository<Quiz>,
    @InjectRepository(QuizResult)
    private quizResultRepository: Repository<QuizResult>,
    private readonly badgeService: BadgeService,
  ) {}

  async generateQuiz(language: string, difficulty: string = 'medium', numQuestions: number = 10): Promise<Quiz> {
    if (!this.gemini) {
      throw new ServiceUnavailableException('AI quiz generation is not configured');
    }

    try {
      const questions = await this.generateQuestionsWithGemini(language, difficulty, numQuestions);
      
      const quiz = new Quiz();
      quiz.language = language;
      quiz.difficulty = difficulty;
      quiz.questions = questions;
      quiz.duration = Math.ceil(numQuestions * 1.5); // 1.5 minutes per question
      quiz.createdAt = new Date();

      return await this.quizRepository.save(quiz);
    } catch (err) {
      // Handle Gemini quota/rate limits gracefully.
      if (this.isGeminiRateLimitError(err)) {
        const cached = await this.findReusableQuiz(language, difficulty, numQuestions);
        if (cached) {
          return cached;
        }

        const retryAfterSeconds = this.extractRetryAfterSeconds(err);
        throw new HttpException(
          {
            statusCode: HttpStatus.TOO_MANY_REQUESTS,
            message: retryAfterSeconds
              ? `AI quiz generation is temporarily rate-limited. Please try again in ~${retryAfterSeconds}s.`
              : 'AI quiz generation is temporarily rate-limited. Please try again shortly.',
            retryAfterSeconds: retryAfterSeconds ?? undefined,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      console.error('[AiQuizService] Error generating quiz:', err);
      throw new InternalServerErrorException(
        `Failed to generate quiz${(err as Error)?.message ? `: ${(err as Error).message}` : ''}`,
      );
    }
  }

  private async findReusableQuiz(language: string, difficulty: string = 'medium', numQuestions: number = 10): Promise<Quiz | null> {
    try {
      const recent = await this.quizRepository.find({
        where: { language, difficulty } as any,
        order: { createdAt: 'DESC' } as any,
        take: 1,
      } as any);

      const candidate = Array.isArray(recent) ? recent[0] : null;
      if (!candidate) return null;
      if (!candidate.createdAt) return null;
      if (!Array.isArray(candidate.questions) || candidate.questions.length !== numQuestions) return null;

      const ageMs = Date.now() - new Date(candidate.createdAt).getTime();
      if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= QUIZ_REUSE_WINDOW_MS) {
        return candidate;
      }
      return null;
    } catch {
      return null;
    }
  }

  private isGeminiRateLimitError(err: unknown): boolean {
    const e = err as any;
    if (e?.status === 429) return true;
    if (e?.error?.code === 429) return true;
    const msg = String(e?.message ?? '');
    return msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded') || msg.includes('code":429');
  }

  private extractRetryAfterSeconds(err: unknown): number | null {
    const e = err as any;

    const retryDelay = e?.error?.details?.find?.((d: any) => String(d?.['@type'] ?? '').includes('RetryInfo'))
      ?.retryDelay;
    if (typeof retryDelay === 'string') {
      const m = retryDelay.match(/(\d+)(?:\.(\d+))?s/);
      if (m) {
        const secs = Number(`${m[1]}${m[2] ? `.${m[2]}` : ''}`);
        return Number.isFinite(secs) ? Math.max(1, Math.ceil(secs)) : null;
      }
    }

    const msg = String(e?.message ?? '');
    const m1 = msg.match(/Please retry in\s*([\d.]+)s/i);
    if (m1) {
      const secs = Number(m1[1]);
      return Number.isFinite(secs) ? Math.max(1, Math.ceil(secs)) : null;
    }
    const m2 = msg.match(/retryDelay"\s*:\s*"([\d.]+)s"/i);
    if (m2) {
      const secs = Number(m2[1]);
      return Number.isFinite(secs) ? Math.max(1, Math.ceil(secs)) : null;
    }
    return null;
  }

  private async generateQuestionsWithGemini(language: string, difficulty: string = 'medium', numQuestions: number = 10): Promise<QuizQuestion[]> {
    const prompt = `You are an expert programming quiz generator. Generate exactly ${numQuestions} multiple-choice questions for ${language} programming at ${difficulty} difficulty level.

Each question must have:
- A clear question text
- 4 options (A, B, C, D)
- The correct answer (0, 1, 2, or 3 for A, B, C, D respectively)
- A brief explanation

Question types should vary based on ${difficulty} level:
- Easy: Basic syntax, core concepts, simple code snippets.
- Medium: Functional programming, common libraries, logical problems, error handling.
- Hard: Advanced architecture, performance optimization, obscure language features, complex algorithms.

Reply with ONLY a valid JSON array (no markdown, no code block, no explanation):
[
  {
    "id": "q1",
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0,
    "explanation": "Why this is the correct answer"
  },
  ...
]

IMPORTANT:
- Generate EXACTLY ${numQuestions} questions
- correctAnswer must be 0, 1, 2, or 3
- Return only the JSON array, nothing else
- Make questions appropriate for ${difficulty} difficulty for someone learning ${language}
`;

    // One fast retry on 429 (some limits are short-lived). If it still fails, bubble up.
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await this.gemini!.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
        });

        const text = response?.text?.trim();
        if (!text) {
          throw new Error('No response from Gemini API');
        }

        const parsed = this.parseJsonFromResponse<QuizQuestion[]>(text);
        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('Invalid response format from Gemini API');
        }

        const normalized = parsed.slice(0, numQuestions).map((q, index) => {
          const rawOptions = Array.isArray(q.options) ? q.options.map(String) : [];
          const options = [...rawOptions.slice(0, 4)];
          while (options.length < 4) options.push('');
          const correct = typeof q.correctAnswer === 'number' ? q.correctAnswer : 0;

          return {
            id: q.id || `q${index + 1}`,
            question: String(q.question),
            options,
            correctAnswer: correct >= 0 && correct <= 3 ? correct : 0,
            explanation: String(q.explanation || 'No explanation provided'),
          };
        });

        if (normalized.length !== numQuestions) {
          throw new Error('Gemini returned an unexpected number of questions');
        }

        return normalized;
      } catch (err) {
        lastErr = err;
        if (!this.isGeminiRateLimitError(err) || attempt === 1) {
          throw err;
        }
        const retryAfterSeconds = this.extractRetryAfterSeconds(err);
        const waitMs = retryAfterSeconds ? Math.min(retryAfterSeconds * 1000, 5000) : 1500;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }

    throw lastErr instanceof Error ? lastErr : new Error('Failed to generate questions');
  }

  private parseJsonFromResponse<T = unknown>(text: string): T {
    // Log the raw response for debugging
    console.log('[AiQuizService] Raw response:', text.substring(0, 500) + '...');
    
    try {
      // Try direct JSON parse first
      return JSON.parse(text);
    } catch {
      // Try to extract JSON from markdown code blocks
      const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (codeBlockMatch) {
        try {
          return JSON.parse(codeBlockMatch[1]);
        } catch {
          // Continue to next attempt
        }
      }
      
      // Try to extract JSON array or object from the text
      const jsonMatch = text.match(/\[[\s\S]*?\](?=\s*$)|\{[\s\S]*?\}(?=\s*$)/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[0]);
        } catch (err) {
          console.error('[AiQuizService] Failed to parse extracted JSON:', jsonMatch[0].substring(0, 200));
          throw new Error('Failed to parse JSON from response');
        }
      }
      throw new Error('No JSON found in response');
    }
  }

  async getQuiz(quizId: string): Promise<Quiz | null> {
    let objectId: ObjectId;
    try {
      objectId = new ObjectId(quizId);
    } catch {
      return null;
    }

    const quiz = await this.quizRepository.findOne({
      where: { _id: objectId },
    });

    if (!quiz) return null;

    // Return quiz without correctAnswer to prevent cheating
    return {
      ...quiz,
      questions: quiz.questions.map((q) => ({
        ...q,
        correctAnswer: undefined as any,
      })),
    };
  }

  async submitQuiz(
    userId: string,
    quizId: string,
    answers: Array<{ questionId: string; selectedAnswer: number }>,
    timeSpent: number,
  ): Promise<QuizResult> {
    const priorCount = await this.quizResultRepository.count({ where: { userId } as any } as any);
    const isFirstQuiz = priorCount === 0;

    const quiz = await this.quizRepository.findOne({
      where: { _id: new ObjectId(quizId) },
    });

    if (!quiz) {
      throw new Error('Quiz not found');
    }

    // Calculate score
    const quizAnswers: QuizAnswer[] = answers.map((answer) => {
      const question = quiz.questions.find((q) => q.id === answer.questionId);
      const isCorrect = question && question.correctAnswer === answer.selectedAnswer;

      return {
        questionId: answer.questionId,
        selectedAnswer: answer.selectedAnswer,
        isCorrect: !!isCorrect,
      };
    });

    const score = quizAnswers.filter((a) => a.isCorrect).length;

    const result = new QuizResult();
    result.userId = userId;
    result.quizId = quizId;
    result.answers = quizAnswers;
    result.score = score;
    result.totalQuestions = quiz.questions.length;
    result.timeSpent = timeSpent;
    result.createdAt = new Date();

    const saved = await this.quizResultRepository.save(result);

    if (isFirstQuiz) {
      // Ensure definition exists so the profile can display name/image.
      await this.badgeService.ensureBadgeDefinition({
        key: BADGE_KEYS.FIRST_QUIZ_COMPLETED,
        name: 'QuizBadge',
        description: 'Completed your first AI quiz',
        imagePath: '/public/Badges/QuizBadge.png',
      });

      await this.badgeService.awardBadgeToUser(userId, BADGE_KEYS.FIRST_QUIZ_COMPLETED);
    }

    const totalQuestions = Number(quiz.questions.length) || 0;
    const scorePercent = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    await this.badgeService.evaluateAndAwardSmartBadges(userId, 'quiz_submitted', {
      quizScorePercent: scorePercent,
    });

    return saved;
  }

  async getQuizResult(resultId: string): Promise<(QuizResult & { quiz: Quiz }) | null> {
    const result = await this.quizResultRepository.findOne({
      where: { _id: new ObjectId(resultId) },
    });

    if (!result) return null;

    const quiz = await this.quizRepository.findOne({
      where: { _id: new ObjectId(result.quizId) },
    });

    if (!quiz) return null;

    return {
      ...result,
      quiz,
    };
  }

  async getUserQuizzes(userId: string): Promise<(QuizResult & { quiz: Quiz })[]> {
    const results = await this.quizResultRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 20,
    });

    // Fetch quiz data for each result to include language
    const resultsWithQuiz = await Promise.all(
      results.map(async (result) => {
        const quiz = await this.quizRepository.findOne({
          where: { _id: new ObjectId(result.quizId) },
        });
        return {
          ...result,
          quiz: quiz || ({ language: 'N/A' } as Quiz),
        };
      }),
    );

    return resultsWithQuiz;
  }
}
