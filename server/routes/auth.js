import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { cleanText, validateEmail } from '../utils/validators.js';

const router = Router();

router.post('/register', async (req, res) => {
  const name = cleanText(req.body.name);
  if (name.length < 2 || name.length > 60) {
    throw new AppError('Name must be between 2 and 60 characters.', 400);
  }
  const email = validateEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new AppError('Password must be 8+ chars with a letter and a number.', 400);
  }
  if (await User.exists({ email })) {
    throw new AppError('An account with this email already exists.', 409);
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'sre',
    team: cleanText(req.body.team).slice(0, 50) || 'Platform Engineering',
  });
  res.status(201).json({ token: signToken(user._id), user: user.toSafeJSON() });
});

router.post('/login', async (req, res) => {
  const email = validateEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Incorrect email or password.', 401);
  }
  res.json({ token: signToken(user._id), user: user.toSafeJSON() });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

export default router;
