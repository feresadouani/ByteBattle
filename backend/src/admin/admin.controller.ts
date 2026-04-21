import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard';
import { AuthGuard } from '../auth/auth.guard';
import { AdminService, AdminStats, RecentUser, RecentTicket } from './admin.service';

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  async getStats(): Promise<AdminStats> {
    return this.adminService.getStats();
  }

  @Get('dashboard')
  async getDashboard(
    @Query('usersLimit') usersLimit?: string,
    @Query('ticketsLimit') ticketsLimit?: string,
  ) {
    const [stats, recentUsers, recentTickets, pendingReviews, languageStats] = await Promise.all([
      this.adminService.getStats(),
      this.adminService.getRecentUsers(usersLimit ? parseInt(usersLimit, 10) : 8),
      this.adminService.getRecentTickets(ticketsLimit ? parseInt(ticketsLimit, 10) : 8),
      this.adminService.getPendingReviews(),
      this.adminService.getLanguageStats(),
    ]);
    return { stats, recentUsers, recentTickets, pendingReviews, languageStats };
  }
}
