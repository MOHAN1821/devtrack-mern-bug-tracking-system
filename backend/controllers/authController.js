const { z } = require('zod');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/helpers');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });
const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(300).optional(),
  password: z.string().min(8).max(72).optional(),
  currentPassword: z.string().optional(),
});

const authResponse = (user) => ({ token: signToken(user._id), user });

// The first registered account becomes the admin; everyone else is a developer.
// Admins can promote others from the Team page. (Avoids anyone self-registering as admin.)
exports.register = asyncHandler(async (req, res) => {
  const data = registerSchema.parse(req.body);
  if (await User.findOne({ email: data.email })) throw new ApiError(409, 'Email is already registered');
  const isFirst = (await User.estimatedDocumentCount()) === 0;
  const user = await User.create({ ...data, role: isFirst ? 'admin' : 'developer' });
  res.status(201).json(authResponse(user));
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw new ApiError(401, 'Invalid email or password');
  res.json(authResponse(user));
});

exports.me = asyncHandler(async (req, res) => res.json({ user: req.user }));

exports.updateProfile = asyncHandler(async (req, res) => {
  const { password, currentPassword, ...rest } = profileSchema.parse(req.body);
  const user = await User.findById(req.user._id).select('+password');
  Object.assign(user, rest);
  if (password) {
    if (!currentPassword || !(await user.matchPassword(currentPassword))) {
      throw new ApiError(400, 'Current password is incorrect');
    }
    user.password = password;
  }
  await user.save();
  res.json({ user });
});
