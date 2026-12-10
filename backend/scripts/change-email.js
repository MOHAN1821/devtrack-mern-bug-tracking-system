require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

(async () => {
  const [oldEmail, newEmail] = process.argv.slice(2).map((e) => String(e || '').trim().toLowerCase());
  if (!oldEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    console.log('Usage: npm run change-email -- old@example.com new@example.com');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  try {
    const user = await User.findOne({ email: oldEmail });
    if (!user) throw new Error(`No account with email ${oldEmail}`);
    if (await User.findOne({ email: newEmail })) throw new Error(`${newEmail} is already used by another account`);
    user.email = newEmail;
    await user.save();
    console.log(`Done: ${oldEmail} -> ${newEmail} (role: ${user.role}). Log in with the new email and the same password.`);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
