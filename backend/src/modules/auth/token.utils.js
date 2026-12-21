import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

export const REFRESH_COOKIE_NAME = 'krikbuzz_refresh';

export function signAccessToken(user, secret, expiresIn = '15m') {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    secret,
    { expiresIn },
  );
}

export function verifyAccessToken(token, secret) {
  return jwt.verify(token, secret);
}

export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseDurationMs(value, fallbackMs = 7 * 24 * 60 * 60 * 1000) {
  if (typeof value !== 'string') return fallbackMs;
  const match = value.trim().match(/^(\d+)([smhd])$/);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return amount * multipliers[unit];
}

export function getRefreshCookieOptions(env, maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: maxAgeMs,
  };
}
