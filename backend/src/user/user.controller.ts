import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseInterceptors, UploadedFile } from '@nestjs/common';
import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import * as multer from 'multer';
import { MongoRepository } from 'typeorm';
import { User } from './User.entity';
import { UserService } from './user.service';
import { Public } from '../auth/public.decorator';

@Controller('user')
export class UserController {
    constructor(private readonly userService: UserService) { }
    @Get("/all")
    async getAllUsers() {
        const users = await this.userService.findAll();
        return users;
    }

    @Public()
    @Get('/leaderboard')
    async getLeaderboardUsers() {
        return this.userService.findAllForLeaderboard();
    }

    @Public()
    @Get("/by-email/:email")
    async getUserByEmail(@Param('email') email: string) {
        const user = await this.userService.findByEmail(email);
        if (!user) {
            return null;
        }
        const { password, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }

    @Patch("/updatepassword/:id")
    async updatePassword(@Param('id') id: string, @Body('newPassword') newPassword: string) {
        const result = await this.userService.updatePassword(id, newPassword);
        return result;
    }
    @Patch("/disable/:id")
    async disableUser(@Param('id') id: string) {
        const result = await this.userService.disableUser(id);
        return result;
    }
    @Delete("/delete/:id")
    async deleteUser(@Param('id') id: string) {
        const result = await this.userService.deleteUser(id);
        return result;
    }

    @Delete("/me")
    async deleteMe(@Req() req: Request & { user?: { sub?: string } }) {
        const sub = req.user?.sub;
        if (!sub) return { message: 'Non authentifié' };
        return this.userService.deleteUser(sub);
    }
    @Patch("/enable/:id")
    async enableUser(@Param('id') id: string) {
        const result = await this.userService.enableUser(id);
        return result;
    }
    @Patch("/update/:id")
    @UseInterceptors(FileInterceptor('profilePicture'))
    async updateProfile(
        @Param('id') id: string,
        @Body() profile: Partial<User>,
        @UploadedFile() file?: multer.File
    ) {
        const result = await this.userService.updateProfileWithPicture(id, profile, file);
        return result;
    }

    /**
     * Add or update a rank for a user in a specific language
     */
    @Post("/:id/ranks")
    async addRankToUser(
        @Param('id') userId: string,
        @Body('languageId') languageId: string,
        @Body('rankId') rankId: string,
        @Body('rank_points') rankPoints?: number,
    ) {
        return this.userService.addRankToUser(userId, languageId, rankId, rankPoints);
    }

    /**
     * Get all ranks for a user
     */
    @Get("/:id/ranks")
    async getUserRanks(@Param('id') userId: string) {
        return this.userService.getUserRanks(userId);
    }

    /**
     * Get a specific rank for a user in a language
     */
    @Get("/:id/ranks/:languageId")
    async getRankForUserLanguage(
        @Param('id') userId: string,
        @Param('languageId') languageId: string,
    ) {
        return this.userService.getRankForUserLanguage(userId, languageId);
    }

    /**
     * Remove a rank for a user in a specific language
     */
    @Delete("/:id/ranks/:languageId")
    async removeRankFromUser(
        @Param('id') userId: string,
        @Param('languageId') languageId: string,
    ) {
        return this.userService.removeRankFromUser(userId, languageId);
    }

    /**
     * Clear all ranks for a user
     */
    @Delete("/:id/ranks")
    async clearUserRanks(@Param('id') userId: string) {
        return this.userService.clearUserRanks(userId);
    }
}