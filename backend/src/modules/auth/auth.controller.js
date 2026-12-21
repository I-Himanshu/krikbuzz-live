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

  const refresh = asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    try {
      const result = await authService.refresh(rawToken, requestMeta(req));
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getRefreshCookieOptions(env, result.refreshTtlMs),
      );
      res.status(200).json({ token: result.token, user: result.user });
    } catch (err) {
      res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions(env, 0));
      throw err;
    }
  });

  const logout = asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logout(rawToken);
    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions(env, 0));
    res.status(200).json({ ok: true });
  });

  const logoutAll = asyncHandler(async (req, res) => {
    await authService.revokeAllForUser(req.user._id);
    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions(env, 0));
    res.status(200).json({ ok: true });
  });

  const listSessions = asyncHandler(async (req, res) => {
    const sessions = await authService.listSessions(req.user._id);
    res.status(200).json({ sessions });
  });

  const revokeSession = asyncHandler(async (req, res) => {
    const session = await authService.revokeSession(req.user._id, req.params.sessionId);
    res.status(200).json({ ok: true, session });
  });

  return { signup, login, refresh, logout, logoutAll, listSessions, revokeSession };
}
