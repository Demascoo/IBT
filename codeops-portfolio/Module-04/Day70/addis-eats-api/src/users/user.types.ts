export type Role = 'customer' | 'courier' | 'restaurant' | 'staff';

export interface User {
  readonly id: number;
  email: string;
  passwordHash: string;
  roles: Role[];
  restaurantId?: number; // set for restaurant accounts
  refreshHash?: string | null; // hash of the current refresh token
}