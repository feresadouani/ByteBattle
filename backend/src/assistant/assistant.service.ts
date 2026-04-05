import {
  BadRequestException,
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ObjectId } from 'mongodb';
import { MongoRepository } from 'typeorm';
import { AssistantConversation, AssistantMessage } from './assistant-conversation.entity';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { User, UserRank, UserRole } from '../user/User.entity';
import { QuizResult } from '../quiz/quiz-result.entity';
import { Game } from '../matchmaking/game.entity';
import { SupportTicket, SupportTicketMessage, SupportTicketStatus } from '../support/support-ticket.entity';

type LeaderboardToolArgs = {
  language?: string;
  searchName?: string;
  limit?: number;
};

type UserProfileToolArgs = {
  userId?: string;
  email?: string;
  includeStats?: boolean;
  includeRanks?: boolean;
};

type UserHistoryToolArgs = {
  userId?: string;
  type?: 'all' | 'quiz' | 'match' | 'assistant' | 'competition';
  category?: 'all' | 'quiz' | 'match' | 'assistant';
  limit?: number;
};

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    @InjectRepository(AssistantConversation)
    private readonly conversationRepository: MongoRepository<AssistantConversation>,
    @InjectRepository(User)
    private readonly userRepository: MongoRepository<User>,
    @InjectRepository(QuizResult)
    private readonly quizResultRepository: MongoRepository<QuizResult>,
    @InjectRepository(Game)
    private readonly gameRepository: MongoRepository<Game>,
    @InjectRepository(SupportTicket)
    private readonly supportTicketRepository: MongoRepository<SupportTicket>,
  ) {}

  private summarizeConversation(convo: AssistantConversation) {
    const sorted = [...(convo.messages ?? [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const last = sorted[0];

    return {
      id: String(convo._id),
      title: convo.title || 'New conversation',
      pinned: !!convo.pinned,
      updatedAt: convo.updatedAt,
      createdAt: convo.createdAt,
      preview: (last?.content ?? '').slice(0, 80),
    };
  }

  private sortConversations(convos: AssistantConversation[]) {
    convos.sort((a, b) => {
      const pinDelta = Number(!!b.pinned) - Number(!!a.pinned);
      if (pinDelta !== 0) return pinDelta;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return convos;
  }

  private deriveTitleFromContent(content: string) {
    const normalized = content.replace(/\s+/g, ' ').trim();
    if (!normalized) return 'New conversation';
    return normalized.length > 48 ? `${normalized.slice(0, 48)}...` : normalized;
  }

  private async getLatestConversation(userId: string): Promise<AssistantConversation | null> {
    const convos = await this.conversationRepository.find({ where: { userId } });
    if (!convos.length) return null;

    this.sortConversations(convos);
    return convos[0];
  }

  private async getOrCreateLatestConversation(userId: string): Promise<AssistantConversation> {
    const existing = await this.getLatestConversation(userId);
    if (existing) {
      if (!existing.messages) existing.messages = [];
      if (!existing.title) existing.title = 'New conversation';
      return existing;
    }

    return this.createConversation(userId);
  }

  private async getConversationById(userId: string, conversationId: string): Promise<AssistantConversation> {
    if (!ObjectId.isValid(conversationId)) {
      throw new NotFoundException('Conversation not found.');
    }

    const _id = new ObjectId(conversationId);
    const convo = await this.conversationRepository.findOne({ where: { _id, userId } as any });
    if (!convo) {
      throw new NotFoundException('Conversation not found.');
    }

    if (!convo.messages) convo.messages = [];
    if (!convo.title) convo.title = 'New conversation';
    if (typeof convo.pinned !== 'boolean') convo.pinned = false;
    return convo;
  }

  async listConversations(userId: string) {
    const convos = await this.conversationRepository.find({ where: { userId } });
    this.sortConversations(convos);
    return convos.map((c) => this.summarizeConversation(c));
  }

  async createConversation(userId: string): Promise<AssistantConversation> {
    const now = new Date();
    const convo = this.conversationRepository.create({
      userId,
      title: 'New conversation',
      pinned: false,
      messages: [],
      createdAt: now,
      updatedAt: now,
    });
    return this.conversationRepository.save(convo);
  }

  async updateConversation(userId: string, conversationId: string, dto: UpdateConversationDto) {
    const convo = await this.getConversationById(userId, conversationId);
    let changed = false;

    if (typeof dto.title === 'string') {
      const trimmed = dto.title.trim();
      if (!trimmed) {
        throw new BadRequestException('Conversation title cannot be empty.');
      }
      convo.title = trimmed;
      changed = true;
    }

    if (typeof dto.pinned === 'boolean') {
      convo.pinned = dto.pinned;
      changed = true;
    }

    if (changed) {
      convo.updatedAt = new Date();
      await this.conversationRepository.save(convo);
    }

    return this.summarizeConversation(convo);
  }

  async deleteConversation(userId: string, conversationId: string) {
    const convo = await this.getConversationById(userId, conversationId);
    await this.conversationRepository.deleteOne({ _id: convo._id } as any);
  }

  async getConversation(userId: string, conversationId?: string): Promise<AssistantConversation> {
    if (conversationId) {
      return this.getConversationById(userId, conversationId);
    }

    return this.getOrCreateLatestConversation(userId);
  }

  private toMistralMessages(messages: AssistantMessage[]) {
    return (messages ?? []).map((m) => ({ role: m.role, content: m.content }));
  }

  private async tryHandleLocalNavigationIntent(content: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const asksNavigation =
      lower.includes('how can i access') ||
      lower.includes('how do i access') ||
      lower.includes('how to access') ||
      lower.includes('where can i find') ||
      lower.includes('where is') ||
      lower.includes('take me to') ||
      lower.includes('open') ||
      lower.includes('go to');

    if (!asksNavigation) return null;

    if (lower.includes('competition') || lower.includes('competitions') || lower.includes('comptition')) {
      return [
        'You can access Competitions from the top navigation bar.',
        '1. Click **Competitions** in the header menu.',
        '2. You will land on the competition page where you can create or join.',
        '',
        'Or access this [Competition](/competitions).',
      ].join('\n');
    }

    if (lower.includes('assistant') || lower.includes('ai chat') || lower.includes('chatbot')) {
      return [
        'Open the assistant from the main menu by clicking **Assistant**.',
        'Or jump directly with [Assistant](/assistant).',
      ].join('\n');
    }

    if (lower.includes('leaderboard')) {
      return [
        'You can view rankings from the leaderboard page.',
        'Open [Leaderboard](/leaderboard).',
      ].join('\n');
    }

    if (lower.includes('quiz')) {
      return [
        'You can start quizzes from the quiz section.',
        'Open [Quiz](/quiz).',
      ].join('\n');
    }

    if (lower.includes('hackathon')) {
      return [
        'You can access hackathons from the events area.',
        'Open [Hackathons](/hackathons).',
      ].join('\n');
    }

    if (lower.includes('support') || lower.includes('ticket')) {
      return [
        'You can contact support from the support pages.',
        'Create a ticket: [Support](/support/new).',
        'Your tickets: [My Tickets](/support/my).',
      ].join('\n');
    }

    if (lower.includes('dashboard')) {
      return [
        'Open your dashboard from your profile menu.',
        'Or go directly to [Dashboard](/dashboard).',
      ].join('\n');
    }

    if (lower.includes('profile')) {
      return [
        'Your profile is available from the account dropdown.',
        'Open [Profile](/profile).',
      ].join('\n');
    }

    if (lower.includes('history')) {
      return [
        'Your activity history is on the history page.',
        'Open [History](/history).',
      ].join('\n');
    }

    if (lower.includes('challenge')) {
      return [
        'Challenges are available from the Learn dropdown.',
        'Open [Highlighted Challenges](/challenges).',
      ].join('\n');
    }

    if (lower.includes('queue')) {
      return [
        'Queue mode is inside the Learn menu.',
        'Open [Highlighted Queue Mode](/mode/queue).',
      ].join('\n');
    }

    return null;
  }

  private normalizeToolArguments(args: any): any {
    if (args == null) return {};
    if (typeof args === 'object') return args;
    if (typeof args !== 'string') return {};
    try {
      return JSON.parse(args);
    } catch {
      return {};
    }
  }

  private getRankForUserLanguage(user: User, languageInput: string): UserRank | null {
    const ranks = Array.isArray(user?.ranks) ? user.ranks : [];
    if (!ranks.length) return null;

    const needle = languageInput.trim().toLowerCase();
    return (
      ranks.find(
        (r) =>
          (r.languageName || '').toLowerCase() === needle ||
          (r.languageName || '').toLowerCase().includes(needle) ||
          (r.languageId || '').toLowerCase() === needle,
      ) || null
    );
  }

  private getBestRank(user: User): UserRank | null {
    const ranks = Array.isArray(user?.ranks) ? user.ranks : [];
    if (!ranks.length) return null;

    return ranks.reduce((best, cur) => {
      if (!best) return cur;
      const bo = Number(best.rank_order) || 0;
      const co = Number(cur.rank_order) || 0;
      if (co !== bo) return co > bo ? cur : best;
      const bp = Number(best.rank_points) || 0;
      const cp = Number(cur.rank_points) || 0;
      return cp > bp ? cur : best;
    }, null as UserRank | null);
  }

  private displayUserName(user: User): string {
    const name = `${user?.firstname || ''} ${user?.lastname || ''}`.trim();
    return name || user?.email || 'Unknown';
  }

  private asStringId(value: any): string {
    if (value == null) return '';
    return String(value).trim();
  }

  private formatDate(value: any): string {
    if (!value) return 'n/a';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'n/a';
    return date.toISOString().slice(0, 10);
  }

  private parseIsoOrNull(value: any): Date | null {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  private isEscalationRequest(content: string): boolean {
    const lower = (content || '').toLowerCase();
    if (!lower.trim()) return false;

    const stuckPhrases = [
      'nothing helped',
      "didn't help",
      'didnt help',
      'not helpful',
      'still stuck',
      "i'm stuck",
      'i am stuck',
      'im stuck',
      'not solved',
      'cant solve',
      "can't solve",
      'need human help',
      'need admin help',
      'no this did not help',
      'this did not help',
      'this didnt help',
    ];

    const explicitTicketAsk =
      lower.includes('create a ticket for me') ||
      lower.includes('open a ticket for me') ||
      lower.includes('create support ticket for me') ||
      lower.includes('open support ticket for me') ||
      lower.includes('create ticket for me') ||
      lower.includes('open ticket for me');

    return stuckPhrases.some((p) => lower.includes(p)) || explicitTicketAsk;
  }

  private async createAutoEscalationTicket(userId: string, triggerMessage: string): Promise<SupportTicket | null> {
    const me = await this.findTargetUser({}, userId);
    if (!me) return null;

    const nowIso = new Date().toISOString();

    // Avoid creating duplicate tickets when the user repeats the same escalation immediately.
    const myTickets = await this.supportTicketRepository.find({ where: { createdById: userId } as any });
    const recentExisting = myTickets
      .filter((t) => (t.subject || '').toLowerCase().startsWith('ai escalation:'))
      .filter((t) => t.status !== SupportTicketStatus.CLOSED)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime())[0];

    if (recentExisting) {
      const updatedAt = this.parseIsoOrNull(recentExisting.updatedAt || recentExisting.createdAt);
      if (updatedAt && Date.now() - updatedAt.getTime() < 5 * 60 * 1000) {
        return recentExisting;
      }
    }

    const admins = await this.userRepository.find({ where: { role: UserRole.ADMIN, active: true } as any });
    const eligibleAdmins = admins.filter((a) => this.asStringId(a._id) !== userId);
    const assignedAdmin = eligibleAdmins.length
      ? eligibleAdmins[Math.floor(Math.random() * eligibleAdmins.length)]
      : null;

    const ticket = new SupportTicket();
    ticket.subject = 'AI Escalation: User still needs help';
    ticket.contactEmail = me.email || '';
    ticket.createdById = userId;
    ticket.createdByName = this.displayUserName(me);
    ticket.createdByAvatarUrl = me.profilePicture || undefined;
    ticket.status = assignedAdmin ? SupportTicketStatus.IN_PROGRESS : SupportTicketStatus.OPEN;
    ticket.assignedAdminId = assignedAdmin ? this.asStringId(assignedAdmin._id) : null;
    ticket.assignedAdminName = assignedAdmin ? this.displayUserName(assignedAdmin) : null;
    ticket.assignedAdminAvatarUrl = assignedAdmin?.profilePicture || null;
    ticket.assignedAt = assignedAdmin ? nowIso : null;

    const firstMessage: SupportTicketMessage = {
      senderRole: 'USER',
      senderId: userId,
      senderName: this.displayUserName(me),
      senderAvatarUrl: me.profilePicture || undefined,
      message: `Auto-created by assistant escalation. User says: "${triggerMessage.trim()}"`,
      createdAt: nowIso,
    };

    ticket.messages = [firstMessage];
    ticket.createdAt = nowIso;
    ticket.updatedAt = nowIso;
    ticket.lastMessageAt = nowIso;

    return this.supportTicketRepository.save(ticket as any);
  }

  private async tryHandleSupportEscalationIntent(content: string, fallbackUserId: string): Promise<string | null> {
    if (!this.isEscalationRequest(content)) return null;

    const ticket = await this.createAutoEscalationTicket(fallbackUserId, content);
    if (!ticket) {
      return 'I could not create a support ticket automatically because your profile could not be loaded. Please open one from Support.';
    }

    const ticketId = this.asStringId(ticket._id) || 'n/a';
    const adminName = (ticket.assignedAdminName || '').trim();
    if (adminName) {
      return `I created a support ticket for you (ID: ${ticketId}) and assigned it to ${adminName}. An admin will contact you soon. Please check your tickets list.`;
    }

    return `I created a support ticket for you (ID: ${ticketId}). An admin will contact you soon. Please check your tickets list.`;
  }

  private getUserScoreFromMatch(match: any, userId: string): number | null {
    const scores = Array.isArray(match?.result?.scores) ? match.result.scores : [];
    const mine = scores.find((s: any) => this.asStringId(s?.userId) === userId);
    if (!mine) return null;
    const value = Number(mine?.score);
    return Number.isFinite(value) ? value : null;
  }

  private inferMatchOutcome(match: any, userId: string): 'Win' | 'Loss' | 'Draw' | 'Played' {
    const winnerId = this.asStringId(match?.result?.winnerId);
    if (winnerId) {
      return winnerId === userId ? 'Win' : 'Loss';
    }

    const scores = Array.isArray(match?.result?.scores) ? match.result.scores : [];
    if (!scores.length) return 'Played';

    const myScore = this.getUserScoreFromMatch(match, userId);
    if (myScore == null) return 'Played';

    const numericScores = scores
      .map((s: any) => Number(s?.score))
      .filter((v: number) => Number.isFinite(v));

    if (!numericScores.length) return 'Played';

    const maxScore = Math.max(...numericScores);
    const winnersCount = numericScores.filter((v: number) => v === maxScore).length;

    if (myScore === maxScore && winnersCount > 1) return 'Draw';
    if (myScore === maxScore) return 'Win';
    return 'Loss';
  }

  private async findTargetUser(rawArgs: UserProfileToolArgs | UserHistoryToolArgs, fallbackUserId: string): Promise<User | null> {
    const args = rawArgs || {};
    const explicitUserId = this.asStringId((args as UserProfileToolArgs).userId);
    const explicitEmail = this.asStringId((args as UserProfileToolArgs).email).toLowerCase();

    if (explicitUserId) {
      const byId = await this.userRepository.findOne({ where: { _id: new ObjectId(explicitUserId) } as any });
      if (byId) return byId;

      const byStringId = await this.userRepository.findOne({ where: { _id: explicitUserId as any } as any });
      if (byStringId) return byStringId;
    }

    if (explicitEmail) {
      const byEmail = await this.userRepository.findOne({ where: { email: explicitEmail } as any });
      if (byEmail) return byEmail;
    }

    if (!ObjectId.isValid(fallbackUserId)) return null;
    return this.userRepository.findOne({ where: { _id: new ObjectId(fallbackUserId) } as any });
  }

  private async executeGetUserProfileTool(rawArgs: UserProfileToolArgs, fallbackUserId: string): Promise<string> {
    const args = rawArgs || {};
    const includeRanks = (args.includeRanks ?? args.includeStats) !== false;
    const user = await this.findTargetUser(args, fallbackUserId);

    if (!user) {
      return 'User profile was not found.';
    }

    const ranks = Array.isArray(user.ranks) ? user.ranks : [];
    const bestRank = this.getBestRank(user);

    const lines: string[] = [
      `User Profile: ${this.displayUserName(user)}`,
      `Email: ${user.email || 'n/a'}`,
      `Role: ${user.role || 'USER'}`,
      `Level: ${Number(user.level) || 1}`,
      `XP: ${Number(user.xp) || 0}`,
      `Status: ${user.active ? 'Active' : 'Inactive'}`,
    ];

    if (bestRank) {
      lines.push(
        `Best Rank: ${bestRank.rankName || 'Ranked'} (${bestRank.languageName || 'Unknown language'}) - ${
          Number(bestRank.rank_points) || 0
        } pts`,
      );
    } else {
      lines.push('Best Rank: Unranked');
    }

    if (includeRanks) {
      if (!ranks.length) {
        lines.push('Ranks: none');
      } else {
        const topRanks = [...ranks]
          .sort((a, b) => {
            const ao = Number(a.rank_order) || 0;
            const bo = Number(b.rank_order) || 0;
            if (ao !== bo) return bo - ao;
            return (Number(b.rank_points) || 0) - (Number(a.rank_points) || 0);
          })
          .slice(0, 5)
          .map((r) => `${r.languageName || 'Unknown'}: ${r.rankName || 'Ranked'} (${Number(r.rank_points) || 0} pts)`);
        lines.push(`Ranks: ${topRanks.join(' | ')}`);
      }
    }

    return lines.join('\n');
  }

  private async executeGetMyRankTool(fallbackUserId: string, language?: string): Promise<string> {
    const user = await this.findTargetUser({}, fallbackUserId);
    if (!user) {
      return 'I could not find your user profile to get your rank.';
    }

    const displayName = this.displayUserName(user);
    const requestedLanguage = (language || '').trim();
    if (requestedLanguage && requestedLanguage.toLowerCase() !== 'all') {
      const rank = this.getRankForUserLanguage(user, requestedLanguage);
      if (!rank) {
        return `${displayName}, you currently do not have a recorded rank in ${requestedLanguage}.`;
      }

      return `${displayName}, your rank in ${rank.languageName || requestedLanguage} is ${rank.rankName || 'Ranked'} with ${
        Number(rank.rank_points) || 0
      } points.`;
    }

    const ranks = Array.isArray(user.ranks) ? user.ranks : [];
    if (!ranks.length) {
      return `${displayName}, you currently have no recorded ranks yet.`;
    }

    const sorted = [...ranks].sort((a, b) => {
      const ao = Number(a.rank_order) || 0;
      const bo = Number(b.rank_order) || 0;
      if (ao !== bo) return bo - ao;
      return (Number(b.rank_points) || 0) - (Number(a.rank_points) || 0);
    });

    const best = sorted[0];
    const preview = sorted
      .slice(0, 5)
      .map((r) => `${r.languageName || 'Unknown'}: ${r.rankName || 'Ranked'} (${Number(r.rank_points) || 0} pts)`)
      .join(' | ');

    return `${displayName}, your best rank is ${best?.rankName || 'Ranked'} in ${best?.languageName || 'Unknown language'} (${Number(
      best?.rank_points,
    ) || 0} pts). All ranks: ${preview}`;
  }

  private async executeGetUserHistoryTool(rawArgs: UserHistoryToolArgs, fallbackUserId: string): Promise<string> {
    const args = rawArgs || {};
    const requestedKind = (args.category || args.type || 'all').toString().toLowerCase();
    const category = requestedKind === 'competition' ? 'match' : requestedKind;
    const parsedLimit = Number(args.limit ?? 5);
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(20, parsedLimit)) : 5;

    const user = await this.findTargetUser(args, fallbackUserId);
    if (!user) {
      return 'User history was not found because the user profile does not exist.';
    }

    const userId = this.asStringId(user._id);
    const includeQuiz = category === 'all' || category === 'quiz';
    const includeMatch = category === 'all' || category === 'match';
    const includeAssistant = category === 'all' || category === 'assistant';

    const lines: string[] = [`User History: ${this.displayUserName(user)}`];

    if (includeQuiz) {
      const quizzes = await this.quizResultRepository.find({ where: { userId } as any });

      if (category === 'quiz' && quizzes.length === 0) {
        return 'You have not completed any quizzes yet.';
      }

      const recentQuiz = quizzes
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, limit)
        .map((q, idx) => {
          const score = Number(q.score) || 0;
          const total = Number(q.totalQuestions) || 0;
          return `${idx + 1}. ${this.formatDate(q.createdAt)} - Quiz ${q.quizId || 'n/a'}: ${score}/${total}`;
        });

      lines.push(`Quiz Attempts: ${quizzes.length}`);
      if (recentQuiz.length) {
        lines.push('Recent Quiz Activity:');
        lines.push(...recentQuiz);
      }
    }

    if (includeMatch) {
      const games = await this.gameRepository.find();
      const related = games
        .filter((g: any) => {
          const winnerId = this.asStringId(g?.result?.winnerId);
          if (winnerId && winnerId === userId) return true;

          const scoreEntries = Array.isArray(g?.result?.scores) ? g.result.scores : [];
          return scoreEntries.some((s: any) => this.asStringId(s?.userId) === userId);
        })
        .sort((a: any, b: any) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime())
        .slice(0, limit)
        .map((g: any, idx: number) => {
          const outcome = this.inferMatchOutcome(g, userId);
          return `${idx + 1}. ${this.formatDate(g?.createdAt)} - Match ${this.asStringId(g?._id) || 'n/a'} (${outcome})`;
        });

      lines.push(`Matches: ${related.length}`);
      if (related.length) {
        lines.push('Recent Match Activity:');
        lines.push(...related);
      }
    }

    if (includeAssistant) {
      const conversations = await this.conversationRepository.find({ where: { userId } as any });
      const totalMessages = conversations.reduce((acc, c) => acc + (Array.isArray(c.messages) ? c.messages.length : 0), 0);
      const recentChats = conversations
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, limit)
        .map((c, idx) => `${idx + 1}. ${this.formatDate(c.updatedAt)} - ${c.title || 'New conversation'}`);

      lines.push(`Assistant Conversations: ${conversations.length}`);
      lines.push(`Assistant Messages: ${totalMessages}`);
      if (recentChats.length) {
        lines.push('Recent Assistant Activity:');
        lines.push(...recentChats);
      }
    }

    return lines.join('\n');
  }

  private async tryHandleLocalAnyQuizIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const asksAnyQuiz =
      (lower.includes('any quiz') || lower.includes('any quizzes') || lower.includes('do i have quiz') || lower.includes('do i have any quizzes')) &&
      !lower.includes('match') &&
      !lower.includes('queue');

    if (!asksAnyQuiz) return null;

    const user = await this.findTargetUser({}, fallbackUserId);
    if (!user) return 'I could not find your profile to check your quiz history.';

    const userId = this.asStringId(user._id);
    const quizzes = await this.quizResultRepository.find({ where: { userId } as any });

    if (!quizzes.length) {
      return 'You have not completed any quizzes yet.';
    }

    return this.executeGetUserHistoryTool({ category: 'quiz', limit: 5 }, fallbackUserId);
  }

  private async executeGetWinSummaryForRecentMatches(fallbackUserId: string, limit = 5): Promise<string> {
    const user = await this.findTargetUser({}, fallbackUserId);
    if (!user) return 'I could not find your profile to check your match outcomes.';

    const userId = this.asStringId(user._id);
    const games = await this.gameRepository.find();
    const related = games
      .filter((g: any) => {
        const winnerId = this.asStringId(g?.result?.winnerId);
        if (winnerId && winnerId === userId) return true;

        const scoreEntries = Array.isArray(g?.result?.scores) ? g.result.scores : [];
        return scoreEntries.some((s: any) => this.asStringId(s?.userId) === userId);
      })
      .sort((a: any, b: any) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime())
      .slice(0, Math.max(1, Math.min(20, limit)));

    if (!related.length) return 'I could not find any recent queue/competition matches for you.';

    const outcomes = related.map((m: any) => ({
      id: this.asStringId(m?._id) || 'n/a',
      date: this.formatDate(m?.createdAt),
      outcome: this.inferMatchOutcome(m, userId),
    }));

    const wins = outcomes.filter((x) => x.outcome === 'Win');
    if (!wins.length) {
      return `In your latest ${related.length} matches, I did not find a win.`;
    }

    const rows = wins.map((w, i) => `${i + 1}. ${w.date} - Match ${w.id} (Win)`);
    return `You won ${wins.length} of your latest ${related.length} matches:\n${rows.join('\n')}`;
  }

  private async executeGetLeaderboardTool(rawArgs: LeaderboardToolArgs): Promise<string> {
    const args = rawArgs || {};
    const language = (args.language ?? 'all').toString().trim();
    const searchName = (args.searchName ?? '').toString().trim().toLowerCase();
    const parsedLimit = Number(args.limit ?? 10);
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(100, parsedLimit)) : 10;

    const users = await this.userRepository.find();

    const filtered = users
      .filter((u) => {
        if (searchName) {
          const userName = this.displayUserName(u).toLowerCase();
          if (!userName.includes(searchName)) return false;
        }

        if (language && language.toLowerCase() !== 'all') {
          return !!this.getRankForUserLanguage(u, language);
        }

        return true;
      })
      .map((u) => {
        const rank = language && language.toLowerCase() !== 'all' ? this.getRankForUserLanguage(u, language) : this.getBestRank(u);
        return { user: u, rank };
      })
      .sort((a, b) => {
        if (!a.rank && !b.rank) return 0;
        if (!a.rank) return 1;
        if (!b.rank) return -1;

        const ao = Number(a.rank.rank_order) || 0;
        const bo = Number(b.rank.rank_order) || 0;
        if (ao !== bo) return bo - ao;

        const ap = Number(a.rank.rank_points) || 0;
        const bp = Number(b.rank.rank_points) || 0;
        return bp - ap;
      })
      .slice(0, limit);

    if (!filtered.length) {
      return 'No leaderboard results found for your filters.';
    }

    const headerLanguage = language && language.toLowerCase() !== 'all' ? language : 'best rank across all languages';
    const lines = filtered.map((row, idx) => {
      if (!row.rank) {
        return `${idx + 1}. ${this.displayUserName(row.user)} - Unranked`;
      }

      const pts = Number(row.rank.rank_points) || 0;
      const rankName = row.rank.rankName || 'Ranked';
      const langName = row.rank.languageName || 'Unknown language';
      return `${idx + 1}. ${this.displayUserName(row.user)} - ${rankName} (${langName}) - ${pts} pts`;
    });

    return `Leaderboard (${headerLanguage}):\n${lines.join('\n')}`;
  }

  private async tryHandleLocalLeaderboardIntent(content: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const leaderboardIntent =
      lower.includes('leaderboard') ||
      lower.includes('top players') ||
      lower.includes('top coders') ||
      lower.includes('global ranking') ||
      lower.includes('rankings');

    if (!leaderboardIntent) return null;

    const limitMatch = lower.match(/(?:top|first)\s+(\d{1,3})/i);
    const limit = limitMatch ? Number(limitMatch[1]) : 10;

    const knownLanguages = ['javascript', 'python', 'php', 'java', 'typescript', 'c++', 'c#', 'go', 'rust'];
    const detectedLanguage = knownLanguages.find((l) => lower.includes(l)) || 'all';

    let searchName = '';
    const byNameMatch = text.match(/(?:for user|for|named|name)\s+([a-zA-Z0-9 _.-]{2,40})$/i);
    if (byNameMatch?.[1]) {
      searchName = byNameMatch[1].trim();
    }

    return this.executeGetLeaderboardTool({
      language: detectedLanguage,
      searchName,
      limit,
    });
  }

  private async tryHandleLocalUserProfileIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const isProfileIntent =
      lower.includes('my profile') ||
      lower.includes('user profile') ||
      lower.includes('account details') ||
      lower.includes('who am i') ||
      lower.includes('show profile') ||
      lower.includes('tell me my name') ||
      lower.includes('what is my name') ||
      lower.includes("what's my name") ||
      lower.includes('whats my name');

    if (!isProfileIntent) return null;

    return this.executeGetUserProfileTool({}, fallbackUserId);
  }

  private async tryHandleLocalUserRankIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const isRankIntent =
      lower.includes('my rank') ||
      lower.includes('my ranking') ||
      lower.includes('ranks in') ||
      lower.includes('ranking in') ||
      lower.includes('rank in all languages') ||
      lower.includes('ranking in all languages');

    if (!isRankIntent) return null;

    const knownLanguages = ['javascript', 'python', 'php', 'java', 'typescript', 'c++', 'c#', 'go', 'rust'];
    const detectedLanguage = knownLanguages.find((l) => lower.includes(l));
    const language = lower.includes('all languages') ? 'all' : detectedLanguage;

    return this.executeGetMyRankTool(fallbackUserId, language);
  }

  private async tryHandleLocalUserHistoryIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const isHistoryIntent =
      lower.includes('user history') ||
      lower.includes('my history') ||
      lower.includes('recent activity') ||
      lower.includes('activity history') ||
      lower.includes('show history') ||
      lower.includes('competition history') ||
      lower.includes('queue history') ||
      lower.includes('match history') ||
      lower.includes('quiz history') ||
      lower.includes('quiz result') ||
      lower.includes('quiz results') ||
      lower.includes('last quiz') ||
      lower.includes('last quiz i did') ||
      lower.includes('last match') ||
      lower.includes('last matches') ||
      lower.includes('result of my last') ||
      lower.includes('results of my last');

    if (!isHistoryIntent) return null;

    let category: UserHistoryToolArgs['category'] = 'all';
    if (lower.includes('quiz')) category = 'quiz';
    if (lower.includes('match') || lower.includes('queue') || lower.includes('competition')) category = 'match';
    if (lower.includes('assistant') || lower.includes('chat')) category = 'assistant';

    const limitMatch = lower.match(/(?:top|last|recent|first)\s+(\d{1,2})/i);
    const trailingCountMatch = lower.match(/(\d{1,2})\s+(?:matches|games)\b/i);
    const limit = limitMatch ? Number(limitMatch[1]) : 5;
    const inferredLimit = trailingCountMatch ? Number(trailingCountMatch[1]) : limit;
    const singularQuizRequest =
      category === 'quiz' &&
      (lower.includes('last quiz') || lower.includes('last quiz i did') || lower.includes('the last quiz'));
    const finalLimit = singularQuizRequest ? 1 : inferredLimit;

    return this.executeGetUserHistoryTool({ category, limit: finalLimit }, fallbackUserId);
  }

  private async tryHandleLocalLastQuizResultIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const asksLastQuiz =
      (lower.includes('last quiz') || lower.includes('last quiz i did') || lower.includes('latest quiz')) &&
      (lower.includes('result') || lower.includes('results') || lower.includes('score') || lower.includes('did'));

    if (!asksLastQuiz) return null;

    const user = await this.findTargetUser({}, fallbackUserId);
    if (!user) return 'I could not find your profile to check your latest quiz result.';

    const userId = this.asStringId(user._id);
    const quizzes = await this.quizResultRepository.find({ where: { userId } as any });
    if (!quizzes.length) {
      return 'I could not find any quiz attempts for your account yet.';
    }

    const last = [...quizzes].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const score = Number(last.score) || 0;
    const total = Number(last.totalQuestions) || 0;
    const timeSpent = Number(last.timeSpent) || 0;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;

    return `Your latest quiz was on ${this.formatDate(last.createdAt)} (Quiz ${last.quizId || 'n/a'}). Score: ${score}/${total} (${percent}%). Time spent: ${timeSpent}s.`;
  }

  private tryParseInputJson(content: string): any | null {
    const text = (content || '').trim();
    if (!(text.startsWith('{') && text.endsWith('}'))) return null;

    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private async tryHandleJsonToolInput(content: string, fallbackUserId: string): Promise<string | null> {
    const parsed = this.tryParseInputJson(content);
    if (!parsed) return null;

    const obj = parsed as Record<string, any>;
    const hasHistoryShape =
      typeof obj.type === 'string' ||
      typeof obj.category === 'string' ||
      (typeof obj.limit !== 'undefined' && (obj.type === 'competition' || obj.type === 'match'));
    if (hasHistoryShape) {
      return this.executeGetUserHistoryTool(
        {
          type: obj.type,
          category: obj.category,
          userId: obj.userId,
          limit: obj.limit,
        },
        fallbackUserId,
      );
    }

    const hasLeaderboardShape =
      typeof obj.language === 'string' ||
      typeof obj.searchName === 'string' ||
      (typeof obj.limit !== 'undefined' && !obj.type && !obj.category);
    if (hasLeaderboardShape) {
      return this.executeGetLeaderboardTool({
        language: obj.language,
        searchName: obj.searchName,
        limit: obj.limit,
      });
    }

    const hasProfileShape =
      typeof obj.includeStats !== 'undefined' ||
      typeof obj.includeRanks !== 'undefined' ||
      typeof obj.email === 'string' ||
      typeof obj.userId === 'string';
    if (hasProfileShape) {
      return this.executeGetUserProfileTool(
        {
          includeStats: obj.includeStats,
          includeRanks: obj.includeRanks,
          email: obj.email,
          userId: obj.userId,
        },
        fallbackUserId,
      );
    }

    return 'I recognized JSON input, but it did not match a supported tool payload.';
  }

  private async tryHandleLocalLastMatchOutcomeIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const asksLastOutcome =
      (lower.includes('did i win') || lower.includes('did i lose') || lower.includes('did i win my last')) &&
      (lower.includes('match') || lower.includes('queue') || lower.includes('game') || lower.includes('competition'));

    if (!asksLastOutcome) return null;

    const user = await this.findTargetUser({}, fallbackUserId);
    if (!user) return 'I could not find your profile to check your last match result.';

    const userId = this.asStringId(user._id);
    const games = await this.gameRepository.find();
    const related = games
      .filter((g: any) => {
        const winnerId = this.asStringId(g?.result?.winnerId);
        if (winnerId && winnerId === userId) return true;

        const scoreEntries = Array.isArray(g?.result?.scores) ? g.result.scores : [];
        return scoreEntries.some((s: any) => this.asStringId(s?.userId) === userId);
      })
      .sort((a: any, b: any) => new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime());

    if (!related.length) {
      return 'I could not find any previous queue/competition match for you.';
    }

    const last = related[0] as any;
    const outcome = this.inferMatchOutcome(last, userId);
    const when = this.formatDate(last?.createdAt);
    const matchId = this.asStringId(last?._id) || 'n/a';

    if (outcome === 'Played') {
      return `Your latest queue match (${matchId}) on ${when} has no final winner recorded yet.`;
    }

    if (outcome === 'Win') {
      return `Yes, you won your latest queue match (${matchId}) on ${when}.`;
    }

    if (outcome === 'Draw') {
      return `Your latest queue match (${matchId}) on ${when} ended in a draw.`;
    }

    return `No, you did not win your latest queue match (${matchId}) on ${when}.`;
  }

  private async tryHandleLocalWhichMatchesDidIWinIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const text = (content || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const isWinListIntent =
      (lower.includes('which one') || lower.includes('which matches') || lower.includes('list')) &&
      (lower.includes('did i win') || lower.includes('i won'));

    if (!isWinListIntent) return null;

    const limitMatch = lower.match(/(?:last|latest|top|first)\s+(\d{1,2})/i);
    const limit = limitMatch ? Number(limitMatch[1]) : 5;
    return this.executeGetWinSummaryForRecentMatches(fallbackUserId, limit);
  }

  private async tryHandleLocalToolIntent(content: string, fallbackUserId: string): Promise<string | null> {
    const handlers = [
      () => this.tryHandleLocalNavigationIntent(content),
      () => this.tryHandleSupportEscalationIntent(content, fallbackUserId),
      () => this.tryHandleJsonToolInput(content, fallbackUserId),
      () => this.tryHandleLocalAnyQuizIntent(content, fallbackUserId),
      () => this.tryHandleLocalLastQuizResultIntent(content, fallbackUserId),
      () => this.tryHandleLocalWhichMatchesDidIWinIntent(content, fallbackUserId),
      () => this.tryHandleLocalLastMatchOutcomeIntent(content, fallbackUserId),
      () => this.tryHandleLocalLeaderboardIntent(content),
      () => this.tryHandleLocalUserRankIntent(content, fallbackUserId),
      () => this.tryHandleLocalUserProfileIntent(content, fallbackUserId),
      () => this.tryHandleLocalUserHistoryIntent(content, fallbackUserId),
    ];

    for (const handler of handlers) {
      const value = await handler();
      if (value) return value;
    }

    return null;
  }

  private flattenText(value: any): string[] {
    if (value == null) return [];
    if (typeof value === 'string') return value.trim() ? [value] : [];
    if (Array.isArray(value)) return value.flatMap((v) => this.flattenText(v));
    if (typeof value !== 'object') return [];

    const parts: string[] = [];

    if (typeof value.text === 'string') parts.push(value.text);
    if (typeof value.output_text === 'string') parts.push(value.output_text);
    if (typeof value.outputText === 'string') parts.push(value.outputText);
    if (typeof value.content === 'string') parts.push(value.content);

    if (Array.isArray(value.content)) {
      parts.push(...this.flattenText(value.content));
    }

    if (value.message) parts.push(...this.flattenText(value.message));
    if (value.messages) parts.push(...this.flattenText(value.messages));
    if (value.output) parts.push(...this.flattenText(value.output));
    if (value.outputs) parts.push(...this.flattenText(value.outputs));
    if (value.choices) parts.push(...this.flattenText(value.choices));
    if (value.delta) parts.push(...this.flattenText(value.delta));

    return parts
      .filter((p) => typeof p === 'string' && p.trim().length > 0)
      .filter((p) => !this.isModelEventToken(p));
  }

  private isModelEventToken(value: string): boolean {
    const token = (value || '').trim().toLowerCase();
    if (!token) return true;

    if (
      token === 'conversation.response' ||
      token === 'message.output_text.delta' ||
      token === 'message.output_text.done' ||
      token === 'message.created' ||
      token === 'conversation.item.created' ||
      token === 'response.output_text.delta' ||
      token === 'response.output_text.done'
    ) {
      return true;
    }

    return /^(conversation|message|response)\.[a-z0-9_.-]+$/i.test(token);
  }

  private isMeaningfulAssistantText(value: string): boolean {
    const text = (value || '').trim();
    if (!text) return false;
    if (this.isModelEventToken(text)) return false;
    if (this.looksLikeToolArgumentsJson(text)) return false;
    return true;
  }

  private looksLikeToolArgumentsJson(value: string): boolean {
    const text = (value || '').trim();
    if (!(text.startsWith('{') && text.endsWith('}'))) return false;

    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;

      const keys = Object.keys(parsed);
      if (!keys.length) return true;

      const knownArgKeys = new Set([
        'includeStats',
        'includeRanks',
        'type',
        'language',
        'searchName',
        'limit',
        'userId',
        'email',
        'category',
      ]);

      return keys.every((k) => knownArgKeys.has(k));
    } catch {
      return false;
    }
  }

  private hasToolCallInResponse(response: any): boolean {
    const hasNestedToolSignal = (node: any): boolean => {
      if (!node || typeof node !== 'object') return false;

      if (
        Array.isArray((node as any).tool_calls) ||
        typeof (node as any).tool_name === 'string' ||
        typeof (node as any).function_name === 'string' ||
        typeof (node as any).functionCall === 'object' ||
        (typeof (node as any).type === 'string' &&
          ((node as any).type.toLowerCase().includes('tool') ||
            (node as any).type.toLowerCase().includes('function_call')))
      ) {
        return true;
      }

      const values = Array.isArray(node) ? node : Object.values(node);
      return values.some((v) => hasNestedToolSignal(v));
    };

    const fromChoices = Array.isArray(response?.choices)
      ? response.choices.some((c: any) => Array.isArray(c?.message?.tool_calls) && c.message.tool_calls.length > 0)
      : false;

    const fromRoot = Array.isArray(response?.tool_calls) && response.tool_calls.length > 0;

    const fromOutputs = Array.isArray(response?.outputs)
      ? response.outputs.some(
          (o: any) =>
            Array.isArray(o?.tool_calls) ||
            o?.type === 'tool_call' ||
            o?.type === 'function_call' ||
            typeof o?.tool_name === 'string',
        )
      : false;

    const fromOutput = Array.isArray(response?.output)
      ? response.output.some(
          (o: any) =>
            Array.isArray(o?.tool_calls) ||
            o?.type === 'tool_call' ||
            o?.type === 'function_call' ||
            typeof o?.tool_name === 'string',
        )
      : false;

    return fromRoot || fromChoices || fromOutputs || fromOutput || hasNestedToolSignal(response);
  }

  private collectStringCandidates(value: any, seen: WeakSet<object> = new WeakSet()): string[] {
    if (value == null) return [];
    if (typeof value === 'string') {
      const v = value.trim();
      return v ? [v] : [];
    }

    if (typeof value !== 'object') return [];

    if (seen.has(value)) return [];
    seen.add(value);

    if (Array.isArray(value)) {
      return value.flatMap((v) => this.collectStringCandidates(v, seen));
    }

    return Object.values(value).flatMap((v) => this.collectStringCandidates(v, seen));
  }

  private pickLikelyHumanText(candidates: string[]): string {
    const filtered = candidates
      .map((s) => s.trim())
      .filter((s) => s.length >= 10)
      .filter((s) => !this.isModelEventToken(s))
      .filter((s) => !/^https?:\/\//i.test(s))
      .filter((s) => !/^[a-zA-Z0-9_-]{20,}$/.test(s))
      .filter((s) => !/^(ag_|conv_|msg_|tool_|call_)/i.test(s));

    if (!filtered.length) return '';

    filtered.sort((a, b) => {
      const score = (text: string) => {
        const hasSpace = /\s/.test(text) ? 2 : 0;
        const hasSentence = /[.!?]/.test(text) ? 2 : 0;
        const alphaCount = (text.match(/[a-zA-Z]/g) || []).length;
        return hasSpace + hasSentence + alphaCount / 100 + Math.min(text.length, 400) / 1000;
      };
      return score(b) - score(a);
    });

    return filtered[0] || '';
  }

  private async callMistralAgent(messages: AssistantMessage[]): Promise<string> {
    const apiKey = (process.env.MISTRAL_API_KEY ?? '').trim();
    const agentId = (process.env.MISTRAL_AGENT_ID ?? '').trim();
    const rawVersion = (process.env.MISTRAL_AGENT_VERSION ?? '').trim();
    const parsedVersion = Number(rawVersion);
    const useExplicitVersion = rawVersion.length > 0 && Number.isFinite(parsedVersion) && parsedVersion > 0;

    if (!apiKey || !agentId) {
      throw new InternalServerErrorException(
        'Mistral is not configured. Set MISTRAL_API_KEY and MISTRAL_AGENT_ID in backend environment variables.',
      );
    }

    // Lazy import to avoid crashing app if dependency is missing during install.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Mistral } = require('@mistralai/mistralai');

    const client = new Mistral({ apiKey });

    const inputs = this.toMistralMessages(messages);

    let response: any;
    try {
      const payload: any = {
        agentId,
        inputs,
      };

      // If no explicit version is set, Mistral resolves to the latest saved version.
      if (useExplicitVersion) {
        payload.agentVersion = parsedVersion;
      }

      response = await client.beta.conversations.start(payload);
    } catch (error: any) {
      const upstreamMessage =
        error?.response?.data?.message ||
        error?.response?.message ||
        error?.message ||
        'Unknown upstream error';

      this.logger.error(`Mistral request failed: ${upstreamMessage}`);
      throw new BadGatewayException(`Mistral request failed: ${upstreamMessage}`);
    }

    // The SDK response shape varies across versions; flatten several known formats.
    const parts = [
      ...this.flattenText(response),
      ...this.flattenText(response?.data),
      ...this.flattenText(typeof response?.toJSON === 'function' ? response.toJSON() : null),
    ];
    const mergedText = parts.join('\n').trim();

    if (this.isMeaningfulAssistantText(mergedText)) {
      return mergedText;
    }

    if (this.hasToolCallInResponse(response)) {
      this.logger.warn('Mistral response contained tool/function calls without direct text output.');
      return 'I tried to call a tool/function, but tool execution is not configured in this chat backend yet.';
    }

    const heuristicText = this.pickLikelyHumanText([
      ...this.collectStringCandidates(response),
      ...this.collectStringCandidates(response?.data),
      ...this.collectStringCandidates(typeof response?.toJSON === 'function' ? response.toJSON() : null),
    ]);

    if (heuristicText) {
      this.logger.warn('Mistral returned non-standard payload; recovered text using heuristic extraction.');
      return heuristicText;
    }

    this.logger.warn('Mistral returned a non-text response format. Returning fallback message.');
    return 'I could not parse the assistant response format from the AI provider. Please try again in a moment.';
  }

  async sendMessage(userId: string, content: string, conversationId?: string) {
    const convo = conversationId
      ? await this.getConversationById(userId, conversationId)
      : await this.getOrCreateLatestConversation(userId);

    const now = new Date();
    const userMsg: AssistantMessage = { role: 'user', content, createdAt: now };
    convo.messages = [...(convo.messages ?? []), userMsg];
    if (!convo.title || convo.title === 'New conversation') {
      convo.title = this.deriveTitleFromContent(content);
    }

    // Limit history sent to the agent to avoid huge payloads
    const historyForModel = convo.messages.slice(-40);

    let replyText = '';
    try {
      const localToolReply = await this.tryHandleLocalToolIntent(content, userId);
      if (localToolReply) {
        replyText = localToolReply;
      } else {
        replyText = await this.callMistralAgent(historyForModel);
      }
    } catch (e) {
      throw e;
    }

    if (!replyText || !replyText.trim()) {
      replyText = 'I could not parse the assistant response format from the AI provider. Please try again in a moment.';
    }

    const assistantMsg: AssistantMessage = {
      role: 'assistant',
      content: replyText,
      createdAt: new Date(),
    };

    convo.messages.push(assistantMsg);
    convo.updatedAt = new Date();

    await this.conversationRepository.save(convo);

    return {
      conversationId: String(convo._id),
      reply: replyText,
      messages: convo.messages,
      conversation: this.summarizeConversation(convo),
    };
  }
}
