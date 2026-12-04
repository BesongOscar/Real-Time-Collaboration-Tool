// apps/api/src/auth/types/authenticated-user.ts
export interface AuthenticatedUser {
  userId: string;
  email: string;
  username: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  username: string;
}

export interface PublicUser {  // This interface represents a user object that can be safely exposed to the public without revealing sensitive information. while type is used for internal representation of the user, PublicUser is used for external representation, such as in API responses.
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
}