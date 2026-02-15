import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { UsersService } from '../users/users.service';
import { UserRole } from '../users/user-role.enum';
import { RedisService } from '../redis/redis.service';
import { JwtPayload, RefreshPayload } from './jwt-payload';
import type { StringValue } from 'ms';

@Injectable()
export class AuthService {
  private readonly accessTtl: StringValue;
  private readonly refreshTtl: StringValue;
  private readonly refreshTtlSeconds: number;
  private readonly resetTtlSeconds: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    this.accessTtl = this.configService.get<string>(
      'JWT_ACCESS_EXPIRES_IN',
      '15m',
    ) as StringValue;
    this.refreshTtl = this.configService.get<string>(
      'JWT_REFRESH_EXPIRES_IN',
      '7d',
    ) as StringValue;
    this.refreshTtlSeconds = this.configService.get<number>(
      'JWT_REFRESH_TTL_SECONDS',
      60 * 60 * 24 * 7,
    );
    this.resetTtlSeconds = this.configService.get<number>(
      'PASSWORD_RESET_TTL_SECONDS',
      60 * 15,
    );
  }

  async register(email: string, password: string, role?: UserRole) {
    const existing = await this.usersService.findByEmail(email);
    if (existing) {
      throw new BadRequestException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.usersService.createUser(email, passwordHash, role);

    return this.issueTokens(user.id, user.email, user.role);
  }

  async login(email: string, password: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueTokens(user.id, user.email, user.role);
  }

  async refresh(payload: RefreshPayload) {
    const redis = this.redisService.getClient();
    const tokenKey = `refresh:${payload.tokenId}`;
    const storedUserId = await redis.get(tokenKey);

    if (!storedUserId || storedUserId !== payload.sub) {
      throw new UnauthorizedException('Refresh token invalid');
    }

    await redis.del(tokenKey);

    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.issueTokens(user.id, user.email, user.role);
  }

  async logout(payload: RefreshPayload) {
    const redis = this.redisService.getClient();
    await redis.del(`refresh:${payload.tokenId}`);
  }

  async requestPasswordReset(email: string) {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      return { message: 'If the account exists, a reset token was issued.' };
    }

    const token = uuidv4();
    const redis = this.redisService.getClient();
    await redis.set(`reset:${token}`, user.id, 'EX', this.resetTtlSeconds);

    return {
      message: 'Reset token generated. Use it to reset the password.',
      token,
      expiresInSeconds: this.resetTtlSeconds,
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const redis = this.redisService.getClient();
    const userId = await redis.get(`reset:${token}`);

    if (!userId) {
      throw new UnauthorizedException('Reset token invalid or expired');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.usersService.updatePassword(userId, passwordHash);
    await redis.del(`reset:${token}`);

    return { message: 'Password updated successfully' };
  }

  private async issueTokens(userId: string, email: string, role: UserRole) {
    const payload: JwtPayload = { sub: userId, email, role };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>(
        'JWT_ACCESS_SECRET',
        'access_secret',
      ),
      expiresIn: this.accessTtl,
    });

    const tokenId = uuidv4();
    const refreshPayload: RefreshPayload = { sub: userId, tokenId };
    const refreshToken = await this.jwtService.signAsync(refreshPayload, {
      secret: this.configService.get<string>(
        'JWT_REFRESH_SECRET',
        'refresh_secret',
      ),
      expiresIn: this.refreshTtl,
    });

    const redis = this.redisService.getClient();
    await redis.set(`refresh:${tokenId}`, userId, 'EX', this.refreshTtlSeconds);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTtl,
    };
  }
}
