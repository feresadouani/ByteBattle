import { Body, Controller, Delete, Get, Param, Patch, Post, Request, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/admin.guard';
import { CreateProjectReviewDto } from './dto/create-project-review.dto';
import { FinalizeProjectReviewDto } from './dto/finalize-project-review.dto';
import { ProjectReviewService } from './project-review.service';

@Controller('project-reviews')
export class ProjectReviewController {
  constructor(private readonly reviews: ProjectReviewService) {}

  @Post('submissions')
  async createSubmission(@Request() req, @Body() dto: CreateProjectReviewDto) {
    return this.reviews.createSubmission(dto, req.user);
  }

  @Get('submissions/my')
  async mySubmissions(@Request() req) {
    return this.reviews.listMySubmissions(req.user);
  }

  @Get('submissions/:id')
  async getSubmission(@Request() req, @Param('id') id: string) {
    return this.reviews.getSubmissionForRequester(id, req.user);
  }

  @UseGuards(AdminGuard)
  @Get('admin/submissions')
  async listAll(@Request() req) {
    return this.reviews.listAllForAdmin(req.user);
  }

  @UseGuards(AdminGuard)
  @Get('admin/hackathon/:hackathonId/submissions')
  async listByHackathon(
    @Request() req,
    @Param('hackathonId') hackathonId: string,
  ) {
    return this.reviews.listSubmissionsByHackathonForAdmin(
      hackathonId,
      req.user,
    );
  }

  @UseGuards(AdminGuard)
  @Get('admin/submissions/:id')
  async getAdminSubmission(@Request() req, @Param('id') id: string) {
    return this.reviews.getSubmissionForRequester(id, req.user);
  }

  @UseGuards(AdminGuard)
  @Patch('admin/submissions/:id/finalize')
  async finalizeSubmission(@Request() req, @Param('id') id: string, @Body() dto: FinalizeProjectReviewDto) {
    return this.reviews.finalizeSubmission(id, dto, req.user);
  }

  @UseGuards(AdminGuard)
  @Delete('admin/submissions/:id')
  async deleteSubmission(@Request() req, @Param('id') id: string) {
    return this.reviews.deleteSubmission(id, req.user);
  }
}
