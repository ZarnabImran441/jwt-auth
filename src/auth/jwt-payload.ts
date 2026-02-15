import { UserRole } from '../users/user-role.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface RefreshPayload {
  sub: string;
  tokenId: string;
}
