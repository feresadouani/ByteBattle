import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import { UserService } from '../user/user.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private reflector: Reflector,
    private userService: UserService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { cookies?: Record<string, string>; user?: unknown }>();
    const token = request.cookies?.access_token;

    if (!token) {
      throw new UnauthorizedException();
    }

    const secret = process.env.JWT_SECRET;

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub?: string;
        email?: string;
        role?: string;
      }>(token, { secret });

      // Always hydrate role (and latest email) from DB to ensure role
      // changes (e.g. admin promotion) take effect immediately.
      if (payload?.sub) {
        try {
          const dbUser = await this.userService.findById(payload.sub);
          if (dbUser) {
            payload.role = dbUser.role;
            payload.email = dbUser.email;
          }
        } catch {
          // Ignore DB lookup errors and keep verified JWT payload.
        }
      }

      request.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
