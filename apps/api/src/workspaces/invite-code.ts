import { randomBytes } from 'node:crypto';

export const INVITE_CODE_BYTES = 24;  // 24 bytes = 32 characters in base64url encoding

export function generateInviteCode(): string {    // Generates a secure invite code
  return randomBytes(INVITE_CODE_BYTES).toString('base64url');
}