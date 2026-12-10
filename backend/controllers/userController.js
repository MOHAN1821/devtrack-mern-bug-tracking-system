const { z } = require('zod');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('name email role title').sort('name');
  res.json({ data: users });
});

exports.setRole = asyncHandler(async (req, res) => {
  const { role } = z.object({ role: z.enum(['admin', 'developer']) }).parse(req.body);
  if (String(req.user._id) === req.params.id) throw new ApiError(400, 'You cannot change your own role');
  const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ user });
});
