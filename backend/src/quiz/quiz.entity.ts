import { Entity, Column, ObjectIdColumn, CreateDateColumn } from 'typeorm';
import { ObjectId } from 'mongodb';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

@Entity('quizzes')
export class Quiz {
  @ObjectIdColumn()
  _id: ObjectId;

  @Column()
  language: string;

  @Column({ default: 'medium' })
  difficulty: string;

  @Column()
  questions: QuizQuestion[];

  @Column()
  duration: number; // in minutes

  @CreateDateColumn()
  createdAt: Date;
}
