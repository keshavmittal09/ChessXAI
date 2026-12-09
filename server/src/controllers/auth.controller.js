import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken } from '../middlewares/auth.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { escapeRegex } from '../utils/response.js';

export async function register(req, res) {
  const { username, email, password } = req.body;
  const exists = await User.findOne({ $or: [{ email }, { usernameLower: username.toLowerCase() }] });
  if (exists) throw ApiError.conflict(exists.email === email ? 'Email already registered' : 'Username already taken');
  const user = await User.create({ username, email, passwordHash: await bcrypt.hash(password, 10) });
  created(res, { token: signToken(user), user: user.toSelf() }, 'Account created');
}

export async function login(req, res) {
  const { login: id, password } = req.body;
  const query = id.includes('@') ? { email: id.toLowerCase() } : { usernameLower: new RegExp(`^${escapeRegex(id.toLowerCase())}$`) };
  const user = await User.findOne(query).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw ApiError.unauthorized('Wrong email/username or password');
  }
  if (user.isBanned) throw new ApiError(403, 'BANNED', 'This account has been banned');
  user.lastSeenAt = new Date();
  await user.save();
  ok(res, { token: signToken(user), user: user.toSelf() }, 'Logged in');
}

export async function me(req, res) {
  ok(res, { user: req.user.toSelf() });
}

// JWTs are stateless: logout is the client dropping its token. Endpoint kept for symmetry.
export async function logout(_req, res) {
  ok(res, null, 'Logged out');
}
