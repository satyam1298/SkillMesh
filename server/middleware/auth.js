import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-only-roomsplit-secret-change-me';
}

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError('Authentication required. Please sign in.', 401);
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    throw new AppError('Your session has expired. Please sign in again.', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('Account not found. Please sign in again.', 401);
  }

  req.user = user;
  next();
}
