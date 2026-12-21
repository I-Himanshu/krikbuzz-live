import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { AppError } from '../../utils/AppError.js';
import { Session } from './session.model.js';
import { User } from './user.model.js';
import {
  generateRefreshToken,
  hashToken,
  parseDurationMs,
  signAccessToken,
} from './token.utils.js';

export function createAuthService(env) {
  const refreshTtlMs = parseDurationMs(env.JWT_REFRESH_TTL);

  async function issueSessionAndTokens(user, meta = {}, existingFamilyId = null) {
    const familyId = existingFamilyId || crypto.randomUUID();
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashToken(refreshToken);

    const session = await Session.create({
      userId: user._id,
      familyId,
      refreshTokenHash,
      device: (meta.device || 'Unknown device').slice(0, 180),
      ip: (meta.ip || '').slice(0, 64),
      lastActiveAt: new Date(),
      expiresAt: new Date(Date.now() + refreshTtlMs),
    });

    const token = signAccessToken(user, env.JWT_ACCESS_SECRET, env.JWT_ACCESS_TTL);
    return {
      token,
      user: user.toPublicJSON(),
      refreshToken,
      refreshTtlMs,
      session,
    };
  }

  async function signup({ email, password, name }, meta = {}) {
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError(409, 'Email is already registered', 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Public signup always creates a fan account; admins come only from seed or admin promote.
    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
      name: name.trim(),
      displayName: name.trim(),
      role: 'fan',
    });

    return issueSessionAndTokens(user, meta);
  }

  async function login({ email, password }, meta = {}) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (user.status === 'restricted' || user.status === 'banned') {
      throw new AppError(
        403,
        `Account is ${user.status}${user.restrictionReason ? `: ${user.restrictionReason}` : ''}`,
        'ACCOUNT_RESTRICTED',
      );
    }

    return issueSessionAndTokens(user, meta);
  }

  return {
    signup,
    login,
    issueSessionAndTokens,
    refreshTtlMs,
  };
}
