import { Entity, Column, ObjectIdColumn, CreateDateColumn } from 'typeorm';
import { ObjectId } from 'mongodb';

export interface QuizAnswer {
  questionId: string;
  selectedAnswer: number;
  isCorrect: boolean;
}

@Entity('quiz_results')
export class QuizResult {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  userId: string;

  @Column()
  quizId: string;

  @Column()
  answers: QuizAnswer[];

  @Column()
  score: number;

  @Column()
  totalQuestions: number;

  @Column()
  timeSpent: number; // in seconds

  @CreateDateColumn()
  createdAt: Date;
}
