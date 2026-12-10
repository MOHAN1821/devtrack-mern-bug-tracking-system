require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function setRole(email, role) {
  const user = await User.findOne({ email: String(email).trim().toLowerCase() });
  if (!user) throw new Error(`No account with email ${email}. Register on the website first.`);
  if (user.role === role) return { user, changed: false };
  if (role === 'developer' && user.role === 'admin' && (await User.countDocuments({ role: 'admin' })) === 1) {
    throw new Error('Refusing to demote the last admin.');
  }
  user.role = role;
  await user.save();
  return { user, changed: true };
}

async function main(args) {
  if (!args.length) { console.log('Usage: npm run make-admin -- <email> | --demote <email> | --list'); return 1; }
  if (!process.env.MONGODB_URI) { console.error('MONGODB_URI is not set in backend/.env'); return 1; }
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  try {
    if (args[0] === '--list') {
      const users = await User.find().select('name email role').sort('createdAt').lean();
      users.forEach((u) => console.log(`${u.role.padEnd(9)}  ${u.email}  (${u.name})`));
      return 0;
    }
    const demote = args[0] === '--demote';
    const email = demote ? args[1] : args[0];
    const { user, changed } = await setRole(email, demote ? 'developer' : 'admin');
    console.log(changed ? `${user.email} is now ${user.role}.` : `${user.email} was already ${user.role}.`);
    return 0;
  } catch (err) { console.error(`Error: ${err.message}`); return 1; }
  finally { await mongoose.disconnect(); }
}

if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c));
module.exports = { setRole };
