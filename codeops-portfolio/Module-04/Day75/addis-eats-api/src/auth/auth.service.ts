import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import type { Role, User } from '../users/user.types';

interface Account {
  roles: Role[];
  restaurantId?: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private list(key: string): string[] {
    return (this.config.get<string>(key) ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  // Dev/test only. The request body never chooses a role.
  private accountFor(email: string): Account {
    const e = email.toLowerCase();
    if (this.list('STAFF_EMAILS').includes(e)) return { roles: ['staff'] };
    if (this.list('COURIER_EMAILS').includes(e)) return { roles: ['courier'] };
    const owner = this.list('RESTAURANT_USERS')
      .map((pair) => pair.split(':'))
      .find(([em]) => em === e);
    if (owner) {
      const restaurantId = Number(owner[1]);
      if (Number.isInteger(restaurantId)) {
        return { roles: ['restaurant'], restaurantId };
      }
    }
    return { roles: ['customer'] };
  }

  async register(dto: RegisterDto) {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }
    const passwordHash = await argon2.hash(dto.password);
    const account = this.accountFor(dto.email);
    const user = await this.users.create(
      dto.email,
      passwordHash,
      account.roles,
      account.restaurantId,
    );
    return { id: user.id, email: user.email };
  }

  async login(dto: LoginDto) {
    const user = await this.users.findByEmail(dto.email);
    const valid =
      user && (await argon2.verify(user.passwordHash, dto.password));
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.issueAndStore(user);
  }

  async refresh(refreshToken: string) {
    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync<{ sub: number }>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const user = await this.users.findById(payload.sub);
    const ok =
      user?.refreshHash &&
      (await argon2.verify(user.refreshHash, refreshToken));
    if (!user || !ok) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.issueAndStore(user); // rotation: the new pair replaces the stored hash
  }

  async logout(userId: number): Promise<void> {
    await this.users.setRefreshHash(userId, null);
    // The access token stays valid until it expires (15 minutes).
  }

  private async issueAndStore(user: User) {
    const tokens = await this.issueTokens(user);
    await this.users.setRefreshHash(
      user.id,
      await argon2.hash(tokens.refreshToken),
    );
    return tokens;
  }

  async issueTokens(user: User) {
    const payload = {
      sub: user.id,
      email: user.email,
      roles: user.roles,
      restaurantId: user.restaurantId,
    };
    return {
      accessToken: this.jwt.sign(payload, { expiresIn: '15m' }),
      refreshToken: this.jwt.sign(payload, {
        expiresIn: '7d',
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      }),
    };
  }
}
