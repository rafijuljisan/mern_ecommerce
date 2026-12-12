import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const REFRESH_COOKIE = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id, v: user.tokenVersion }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES,
  });
}

export function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, v: user.tokenVersion }, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.JWT_REFRESH_EXPIRES_DAYS}d`,
  });
}

export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET);
export const verifyRefreshToken = (token) => jwt.verify(token, env.JWT_REFRESH_SECRET);

// The sign-in challenge (password OK, 2FA code still needed) uses its own signing secret,
// so it can never be accepted as an access token.
const CHALLENGE_SECRET = () => `${env.JWT_ACCESS_SECRET}:two-factor-challenge`;

export const signChallengeToken = (user) =>
  jwt.sign({ sub: user.id, v: user.tokenVersion }, CHALLENGE_SECRET(), { expiresIn: '5m' });

export const verifyChallengeToken = (token) => jwt.verify(token, CHALLENGE_SECRET());

export function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: REFRESH_COOKIE_PATH,
  });
}
