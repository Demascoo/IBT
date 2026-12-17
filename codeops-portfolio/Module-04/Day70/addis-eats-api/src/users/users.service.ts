import { Injectable } from '@nestjs/common';
import type { User, Role } from './user.types';

@Injectable()
export class UsersService {
  private readonly users: User[] = [];
  private nextId = 1;

  async findByEmail(email: string): Promise<User | undefined> {
    return this.users.find((u) => u.email === email);
  }

  async findById(id: number): Promise<User | undefined> {
    return this.users.find((u) => u.id === id);
  }

  async create(
    email: string,
    passwordHash: string,
    roles: Role[] = ['customer'],
    restaurantId?: number,
  ): Promise<User> {
    const newUser: User = {
      id: this.nextId++,
      email,
      passwordHash,
      roles,
      restaurantId,
      refreshHash: null,
    };
    this.users.push(newUser);
    return newUser;
  }

  async setRefreshHash(id: number, hash: string | null): Promise<void> {
    const user = await this.findById(id);
    if (user) user.refreshHash = hash;
  }
}
