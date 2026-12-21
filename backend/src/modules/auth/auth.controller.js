import { asyncHandler } from '../../utils/AppError.js';
import { getRefreshCookieOptions, REFRESH_COOKIE_NAME } from './token.utils.js';

function requestMeta(req) {
  return {
    device: req.get('user-agent') || 'Unknown device',
    ip: req.ip || '',
  };
}

export function createAuthController(authService, env) {
  const signup = asyncHandler(async (req, res) => {
    const result = await authService.signup(req.body, requestMeta(req));
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(env, result.refreshTtlMs),
    );
    res.status(201).json({ token: result.token, user: result.user });
  });

  const login = asyncHandler(async (req, res) => {
    const result = await authService.login(req.body, requestMeta(req));
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(env, result.refreshTtlMs),
    );
    res.status(200).json({ token: result.token, user: result.user });
  });

  return { signup, login };
}
