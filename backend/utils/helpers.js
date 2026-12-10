const jwt = require('jsonwebtoken');

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Parses ?page & ?limit into safe numbers.
function paginate(query, defaultLimit = 10) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

// Only allow whitelisted sort keys (prevents arbitrary field sorting / injection).
function parseSort(sort, allowed, fallback = '-createdAt') {
  const field = (sort || fallback).replace(/^-/, '');
  if (!allowed.includes(field)) return fallback;
  return sort || fallback;
}

module.exports = { signToken, escapeRegex, paginate, parseSort };
