import { Entity, ObjectIdColumn, Column } from 'typeorm';

// store matches in a clear collection name 'matches'
@Entity('matches')
export class Game {
  @ObjectIdColumn()
  _id: any;

  @Column()
  players: { 
    clientId?: string; 
    userId?: any; 
    firstname?: string;
    lastname?: string;
    email?: string;
    name?: string;
  }[];

  @Column()
  settings: any;

  @Column()
  createdAt: number;

  @Column({ nullable: true })
  result?: any;
}

