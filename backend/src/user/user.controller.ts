import { Body, Controller, Delete, Get, Param, Patch } from '@nestjs/common';
import { MongoRepository } from 'typeorm';
import { User } from './User.entity';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
    constructor(private readonly userService: UserService) { }
    @Get("/all")
    async getAllUsers() {
        const users = await this.userService.findAll();
        return users;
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
    @Patch("/enable/:id")
    async enableUser(@Param('id') id: string) {
        const result = await this.userService.enableUser(id);
        return result;
    }
    @Patch("/update/:id")
    async updateProfile(@Param('id') id: string, @Body() profile: Partial<User>) {
        const result = await this.userService.updateProfile(id, profile);
        return result;
    }
}
