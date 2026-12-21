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

  async function refresh(rawRefreshToken, meta = {}) {
    if (!rawRefreshToken) {
      throw new AppError(401, 'Refresh token missing', 'REFRESH_MISSING');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const session = await Session.findOne({ refreshTokenHash: tokenHash });
    if (!session) {
      throw new AppError(401, 'Invalid refresh token', 'REFRESH_INVALID');
    }

    if (session.revokedAt || session.replacedByHash) {
      // Reuse of a rotated or revoked refresh token revokes the entire session family.
      await Session.updateMany(
        { familyId: session.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      throw new AppError(
        401,
        'Refresh token reuse detected; session family revoked',
        'TOKEN_REUSE_DETECTED',
      );
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      session.revokedAt = new Date();
      await session.save();
      throw new AppError(401, 'Refresh token expired', 'REFRESH_EXPIRED');
    }

    const user = await User.findById(session.userId);
    if (!user) {
      throw new AppError(401, 'User not found', 'REFRESH_INVALID');
    }

    if (user.status === 'restricted' || user.status === 'banned') {
      await revokeAllForUser(user._id);
      throw new AppError(403, `Account is ${user.status}`, 'ACCOUNT_RESTRICTED');
    }

    const rotated = await issueSessionAndTokens(user, meta, session.familyId);
    session.revokedAt = new Date();
    session.replacedByHash = rotated.session.refreshTokenHash;
    await session.save();

    return rotated;
  }

  async function logout(rawRefreshToken) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await Session.updateOne(
      { refreshTokenHash: tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }

  async function revokeAllForUser(userId) {
    await Session.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }

  async function listSessions(userId) {
    const sessions = await Session.find({
      userId,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActiveAt: -1 })
      .lean();

    return sessions.map((s) => ({
      id: s._id.toString(),
      device: s.device,
      ip: s.ip,
      lastActiveAt: s.lastActiveAt,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
    }));
  }

  async function revokeSession(userId, sessionId) {
    const updated = await Session.findOneAndUpdate(
      { _id: sessionId, userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!updated) {
      throw new AppError(404, 'Active session not found', 'SESSION_NOT_FOUND');
    }
    return { id: updated._id.toString(), revokedAt: updated.revokedAt };
  }

  return {
    signup,
    login,
    refresh,
    logout,
    revokeAllForUser,
    listSessions,
    revokeSession,
    issueSessionAndTokens,
    refreshTtlMs,
  };
}
