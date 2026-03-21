import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GoogleGenAI } from '@google/genai';
import { ObjectId } from 'mongodb';
import { Quiz, QuizQuestion } from './quiz.entity';
import { QuizResult, QuizAnswer } from './quiz-result.entity';

const GEMINI_MODEL = 'gemini-2.5-flash';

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
  ) {}

  async generateQuiz(language: string): Promise<Quiz> {
    if (!this.gemini) {
      throw new Error('Gemini API key is not configured');
    }

    try {
      const questions = await this.generateQuestionsWithGemini(language);
      
      const quiz = new Quiz();
      quiz.language = language;
      quiz.questions = questions;
      quiz.duration = 15; // 15 minutes
      quiz.createdAt = new Date();

      return await this.quizRepository.save(quiz);
    } catch (err) {
      console.error('[AiQuizService] Error generating quiz:', err);
      throw new Error(`Failed to generate quiz: ${(err as Error).message}`);
    }
  }

  private async generateQuestionsWithGemini(language: string): Promise<QuizQuestion[]> {
    const prompt = `You are an expert programming quiz generator. Generate exactly 30 multiple-choice questions for ${language} programming.

Each question must have:
- A clear question text
- 4 options (A, B, C, D)
- The correct answer (0, 1, 2, or 3 for A, B, C, D respectively)
- A brief explanation

Question types should vary:
- Code output questions ("What does this code output?")
- Conceptual questions ("What is X used for?")
- Syntax questions ("Which is correct syntax for X?")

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
- Generate EXACTLY 30 questions
- correctAnswer must be 0, 1, 2, or 3
- Return only the JSON array, nothing else
- Make questions appropriate difficulty for someone learning ${language}
`;

    const response = await this.gemini!.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });

    const text = response?.text?.trim();
    if (!text) {
      throw new Error('No response from Gemini API');
    }

    const questions = this.parseJsonFromResponse<QuizQuestion[]>(text);
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error('Invalid response format from Gemini API');
    }

    // Ensure we have exactly 30 questions
    return questions.slice(0, 30).map((q, index) => ({
      id: q.id || `q${index + 1}`,
      question: String(q.question),
      options: Array.isArray(q.options) ? q.options.map(String) : ['', '', '', ''],
      correctAnswer: typeof q.correctAnswer === 'number' ? q.correctAnswer : 0,
      explanation: String(q.explanation || 'No explanation provided'),
    }));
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

    return await this.quizResultRepository.save(result);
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

  async getUserQuizzes(userId: string): Promise<QuizResult[]> {
    return await this.quizResultRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 20,
    });
  }
}
