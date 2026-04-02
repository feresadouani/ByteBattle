import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Language } from './language.entity';
import { ObjectId } from 'mongodb';
import { CreateLanguageDto } from './dto/create-language.dto';
import { UpdateLanguageDto } from './dto/update-language.dto';

@Injectable()
export class LanguageService {
    constructor(
        @InjectRepository(Language)
        private languageRepository: Repository<Language>,
    ) { }

    /**
     * Get all languages
     */
    async findAll(): Promise<Language[]> {
        return this.languageRepository.find({
            order: { name: 'ASC' },
        });
    }

    /**
     * Get all active languages
     */
    async findAllActive(): Promise<Language[]> {
        return this.languageRepository.find({
            where: { isActive: true },
            order: { name: 'ASC' },
        });
    }

    /**
     * Get a language by ID
     */
    async findOne(id: string): Promise<Language> {
        if (!ObjectId.isValid(id)) {
            throw new NotFoundException('Invalid language ID');
        }

        const language = await this.languageRepository.findOne({
            where: { _id: new ObjectId(id) } as any,
        });

        if (!language) {
            throw new NotFoundException('Language not found');
        }

        return language;
    }

    /**
     * Get a language by name
     */
    async findByName(name: string): Promise<Language | null> {
        return this.languageRepository.findOne({
            where: { name: name.toLowerCase() },
        });
    }

    /**
     * Create a new language
     */
    async create(createDto: CreateLanguageDto, userId?: string): Promise<Language> {
        // Check if language with same name already exists
        const normalizedName = createDto.name.toLowerCase().trim();
        const existing = await this.findByName(normalizedName);

        if (existing) {
            throw new ConflictException(`Language "${createDto.name}" already exists`);
        }

        const language = new Language();
        language.name = normalizedName;
        language.displayName = createDto.displayName || createDto.name;
        language.version = createDto.version;
        language.isActive = createDto.isActive !== undefined ? createDto.isActive : true;
        language.createdAt = new Date();
        language.createdBy = userId;

        return this.languageRepository.save(language);
    }

    /**
     * Update a language
     */
    async update(id: string, updateDto: UpdateLanguageDto): Promise<Language> {
        const language = await this.findOne(id);

        // If name is being updated, check for conflicts
        if (updateDto.name) {
            const normalizedName = updateDto.name.toLowerCase().trim();
            const existing = await this.findByName(normalizedName);

            if (existing && existing._id.toString() !== id) {
                throw new ConflictException(`Language "${updateDto.name}" already exists`);
            }

            language.name = normalizedName;
        }

        if (updateDto.displayName !== undefined) {
            language.displayName = updateDto.displayName;
        }

        if (updateDto.version !== undefined) {
            language.version = updateDto.version;
        }

        if (updateDto.isActive !== undefined) {
            language.isActive = updateDto.isActive;
        }

        language.updatedAt = new Date();

        return this.languageRepository.save(language);
    }

    /**
     * Delete a language
     */
    async remove(id: string): Promise<void> {
        const language = await this.findOne(id);
        await this.languageRepository.remove(language);
    }

    /**
     * Toggle language active status
     */
    async toggleActive(id: string): Promise<Language> {
        const language = await this.findOne(id);
        language.isActive = !language.isActive;
        language.updatedAt = new Date();
        return this.languageRepository.save(language);
    }
}