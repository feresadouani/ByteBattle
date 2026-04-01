import { Entity, ObjectIdColumn, Column, BeforeInsert, BeforeUpdate } from 'typeorm';

// store matches in a clear collection name 'matches'
@Entity('matches')
export class Game {
  @ObjectIdColumn()
  _id: any;

  /** Game mode: 1v1 or 2v2 */
  @Column({ default: '1v1' })
  mode: string;

  /** Flat display names for easy viewing in the database */
  @Column()
  playerNames: string[];

  /** Team assignments for 2v2 mode: { team1: [player1, player2], team2: [player3, player4] } */
  @Column({ nullable: true })
  teams?: any;

  @Column()
  settings: any;

  /** Date stored as ISO string for reliable MongoDB handling and display */
  @Column()
  createdAt: string;

  @Column({
    nullable: true,
  })
  result?: any;

  /** Ensure data is properly formatted before saving */
  @BeforeInsert()
  @BeforeUpdate()
  normalizeData() {
    // Ensure createdAt is an ISO string
    if (!this.createdAt) {
      this.createdAt = new Date().toISOString();
    } else if (typeof this.createdAt === 'number') {
      this.createdAt = new Date(this.createdAt).toISOString();
    }

    // Ensure playerNames is always an array of strings
    if (!Array.isArray(this.playerNames)) {
      this.playerNames = [];
    }

    // Ensure settings is an object
    if (!this.settings) {
      this.settings = {};
    }
  }
}
