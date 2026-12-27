import mongoose from 'mongoose';
import { AppError } from './AppError.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function assertValidId(id, label = 'ID') {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
}

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateEmail(email) {
  const cleaned = cleanText(email).toLowerCase();
  if (!cleaned || !EMAIL_RE.test(cleaned)) {
    throw new AppError('Enter a valid email address.', 400);
  }
  return cleaned;
}

export function validateOptionalUrl(url) {
  const cleaned = cleanText(url);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new AppError('URL must start with http:// or https://.', 400);
    }
    return cleaned;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Enter a valid URL starting with https://.', 400);
  }
}
