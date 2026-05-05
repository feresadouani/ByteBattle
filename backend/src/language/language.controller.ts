import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Request, Patch } from '@nestjs/common';
import { LanguageService } from './language.service';
import { AuthGuard } from '../auth/auth.guard';
import { Public } from '../auth/public.decorator';
import { CreateLanguageDto } from './dto/create-language.dto';
import { UpdateLanguageDto } from './dto/update-language.dto';

@Controller('languages')
export class LanguageController {
    constructor(private languageService: LanguageService) { }

    /**
     * Get all languages — public (e.g. leaderboard filters without login)
     */
    @Public()
    @Get()
    async getAllLanguages() {
        return this.languageService.findAll();
    }

    /**
     * Get all active languages - Available to all authenticated users
     */
    @UseGuards(AuthGuard)
    @Get('active')
    async getActiveLanguages() {
        return this.languageService.findAllActive();
    }

    /**
     * Get a specific language by ID
     */
    @UseGuards(AuthGuard)
    @Get(':id')
    async getLanguage(@Param('id') id: string) {
        return this.languageService.findOne(id);
    }

    /**
     * Create a new language - Available to all authenticated users
     */
    @UseGuards(AuthGuard)
    @Post()
    async createLanguage(@Request() req, @Body() createDto: CreateLanguageDto) {
        return this.languageService.create(createDto, req.user.sub);
    }

    /**
     * Update a language - Available to all authenticated users
     */
    @UseGuards(AuthGuard)
    @Put(':id')
    async updateLanguage(@Param('id') id: string, @Body() updateDto: UpdateLanguageDto) {
        return this.languageService.update(id, updateDto);
    }

    /**
     * Toggle language active status
     */
    @UseGuards(AuthGuard)
    @Patch(':id/toggle-active')
    async toggleActive(@Param('id') id: string) {
        return this.languageService.toggleActive(id);
    }

    /**
     * Delete a language
     */
    @UseGuards(AuthGuard)
    @Delete(':id')
    async deleteLanguage(@Param('id') id: string) {
        await this.languageService.remove(id);
        return { message: 'Language deleted successfully' };
    }
}