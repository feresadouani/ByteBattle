import { Injectable, InternalServerErrorException, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository, Repository } from 'typeorm';
import { User, UserRank } from './User.entity';
import { Language } from '../language/language.entity';
import { Rank } from '../rank/rank.entity';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs';
import * as path from 'path';
import * as multer from 'multer';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: MongoRepository<User>,
    @InjectRepository(Language)
    private readonly languageRepository: Repository<Language>,
    @InjectRepository(Rank)
    private readonly rankRepository: Repository<Rank>,
  ) { }

  async findAll(): Promise<User[]> {
    try {
      const users = await this.userRepository.find();
      if (users.length === 0) {
        throw new NotFoundException("Aucun utilisateur trouvé")
      }
      return users
    }
    catch (error) {
      console.error(error);
      throw new InternalServerErrorException("Erreur");
    }
  }
  async updatePassword(id: string, newPassword: string) {
    try {
      const user = await this.findById(id);
      if (!user) {
        throw new NotFoundException("Utilisateur non trouvé");
      }
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      user.password = hashedPassword;
      await this.userRepository.save(user);
      return { message: "Mot de passe mis à jour avec succès" };
    } catch (error) {
      throw new InternalServerErrorException("Erreur lors de la mise à jour du mot de passe");
    }
  }
  async disableUser(id: string) {
    try {
      const user = await this.findById(id);
      if (!user) {
        throw new NotFoundException("Utilisateur non trouvé");
      }
      user.active = false;
      await this.userRepository.save(user);
      return { message: "Utilisateur désactivé avec succès" };
    } catch (error) {
      throw new InternalServerErrorException("Erreur lors de la désactivation de l'utilisateur");
    }
  }
  async enableUser(id: string) {
    try {
      const user = await this.findById(id);
      if (!user) {
        throw new NotFoundException("Utilisateur non trouvé");
      }
      user.active = true;
      await this.userRepository.save(user);
      return { message: "Utilisateur activé avec succès" };
    } catch (error) {
      throw new InternalServerErrorException("Erreur lors de l'activation de l'utilisateur");
    }
  }
  async deleteUser(id: string) {
    try {
      const user = await this.findById(id);
      if (!user) {
        throw new NotFoundException("Utilisateur non trouvé");
      }
      await this.userRepository.delete({ _id: new ObjectId(id) } as any);
      return { message: "Utilisateur supprimé avec succès" };
    } catch (error) {
      throw new InternalServerErrorException("Erreur lors de la suppression de l'utilisateur");
    }
  }
  async updateProfile(id: string, profile: Partial<User>) {
    try {
      const user = await this.findById(id);
      if (!user) {
        throw new NotFoundException("Utilisateur non trouvé");
      }
      Object.assign(user, profile);
      await this.userRepository.save(user);
      return { message: "Profil mis à jour avec succès" };
    } catch (error) {
      throw new InternalServerErrorException("Erreur lors de la mise à jour du profil");
    }
  }

  async updateProfileWithPicture(id: string, profile: Partial<User>, file?: multer.File) {
    try {
      const user = await this.findById(id);
      if (!user) {
        throw new NotFoundException("Utilisateur non trouvé");
      }

      // Handle file upload if provided
      if (file) {
        try {
          // Create public/img directory if it doesn't exist
          const imgDir = path.join(__dirname, '..', '..', 'public', 'img');
          if (!fs.existsSync(imgDir)) {
            fs.mkdirSync(imgDir, { recursive: true });
          }

          // Generate unique filename
          const timestamp = Date.now();
          const filename = `${timestamp}-${file.originalname}`;
          const filepath = path.join(imgDir, filename);

          // Save file
          fs.writeFileSync(filepath, file.buffer);

          // Update profile with new picture path
          profile.profilePicture = `/public/img/${filename}`;
        } catch (fileError) {
          console.error('File upload error:', fileError);
          throw new InternalServerErrorException("Erreur lors du téléchargement de l'image");
        }
      }

      // Update user with profile data
      Object.assign(user, profile);
      const updatedUser = await this.userRepository.save(user);

      return {
        message: "Profil mis à jour avec succès",
        user: updatedUser,
      };
    } catch (error) {
      console.error('Profile update error:', error);
      if (error instanceof NotFoundException || error instanceof InternalServerErrorException) {
        throw error;
      }
      throw new InternalServerErrorException("Erreur lors de la mise à jour du profil");
    }
  }


  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { email } });
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { _id: new ObjectId(id) } });
  }

  async create(user: Partial<User>): Promise<User> {
    const created = this.userRepository.create(user);
    return this.userRepository.save(created);
  }

  /**
   * Add or update a rank for a user in a specific language
   * Automatically fetches language and rank data from collections
   */
  async addRankToUser(userId: string, languageId: string, rankId: string, rankPoints?: number): Promise<User> {
    if (!ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }
    if (!ObjectId.isValid(languageId)) {
      throw new BadRequestException('Invalid language ID');
    }
    if (!ObjectId.isValid(rankId)) {
      throw new BadRequestException('Invalid rank ID');
    }

    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const language = await this.languageRepository.findOne({
        where: { _id: new ObjectId(languageId) } as any,
      });
    if (!language) {
      throw new NotFoundException('Language not found');
    }

    const rank = await this.rankRepository.findOne({
        where: { _id: new ObjectId(rankId) } as any,
      });
    if (!rank) {
      throw new NotFoundException('Rank not found');
    }

    // Initialize ranks array if it doesn't exist
    if (!user.ranks) {
      user.ranks = [];
    }

    // Remove existing rank for this language if it exists
    user.ranks = user.ranks.filter((r) => r.languageId !== languageId);

    // Add new rank
    const userRank: UserRank = {
      languageId,
      languageName: language.displayName || language.name,
      rankId,
      rankName: rank.name_rank,
      rank_order: rank.rank_order || 0,
      rank_points: rankPoints !== undefined ? rankPoints : undefined,
      current_points: 0, // First time playing, start with 0 points
    };

    user.ranks.push(userRank);
    return this.userRepository.save(user);
  }

  /**
   * Remove a rank for a user in a specific language
   */
  async removeRankFromUser(userId: string, languageId: string): Promise<User> {
    if (!ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.ranks || user.ranks.length === 0) {
      return user;
    }

    user.ranks = user.ranks.filter((r) => r.languageId !== languageId);
    return this.userRepository.save(user);
  }

  /**
   * Get a specific rank for a user in a language
   */
  async getRankForUserLanguage(userId: string, languageId: string): Promise<UserRank | null> {
    if (!ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const user = await this.findById(userId);
    if (!user || !user.ranks) {
      return null;
    }

    return user.ranks.find((r) => r.languageId === languageId) || null;
  }

  /**
   * Get all ranks for a user
   */
  async getUserRanks(userId: string): Promise<UserRank[]> {
    if (!ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const user = await this.findById(userId);
    if (!user || !user.ranks) {
      return [];
    }

    return user.ranks;
  }

  /**
   * Clear all ranks for a user
   */
  async clearUserRanks(userId: string): Promise<User> {
    if (!ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.ranks = [];
    return this.userRepository.save(user);
  }
}