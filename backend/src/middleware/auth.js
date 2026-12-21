import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../modules/auth/token.utils.js';
import { User } from '../modules/auth/user.model.js';

export function createRequireAuth(env) {
  return async function requireAuth(req, _res, next) {
    try {
      const header = req.get('authorization') || '';
      const match = header.match(/^Bearer\s+(.+)$/i);
      if (!match) {
        return next(new AppError(401, 'Authentication required', 'AUTH_REQUIRED'));
      }

      let payload;
      try {
        payload = verifyAccessToken(match[1], env.JWT_ACCESS_SECRET);
      } catch {
        return next(new AppError(401, 'Invalid or expired access token', 'INVALID_TOKEN'));
      }

      const user = await User.findById(payload.sub);
      if (!user) {
        return next(new AppError(401, 'User account not found', 'INVALID_TOKEN'));
      }

      if (user.status === 'restricted' || user.status === 'banned') {
        return next(new AppError(403, `Account is ${user.status}`, 'ACCOUNT_RESTRICTED'));
      }

      req.user = user;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'Insufficient permissions', 'FORBIDDEN'));
    }
    return next();
  };
}
