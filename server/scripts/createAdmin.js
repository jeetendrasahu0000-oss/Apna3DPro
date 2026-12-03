import 'dotenv/config';
import mongoose from 'mongoose';

import connectDB from '../config/db.js';
import User from '../models/User.js';

const ADMIN_PHONE = '6261478315';

async function createAdmin() {
  try {
    await connectDB();

    const phone = ADMIN_PHONE.replace(/\D/g, '');

    if (!process.env.ADMIN_PHONES) {
      throw new Error('ADMIN_PHONES is missing in server/.env');
    }

    const allowedPhones = process.env.ADMIN_PHONES
      .split(',')
      .map((item) => item.replace(/\D/g, ''));

    if (!allowedPhones.includes(phone)) {
      throw new Error('Phone number is not present in ADMIN_PHONES');
    }

    let user = await User.findOne({ phone });

    if (user) {
      user.role = 'admin';
      user.isActive = true;
      user.password = undefined;
      user.authProviders = [
        ...new Set([...(user.authProviders || []), 'phone']),
      ];

      await user.save();

      console.log('Existing account successfully updated to ADMIN.');
    } else {
      user = await User.create({
        name: 'APNA MENS WEAR ADMIN',
        phone,
        role: 'admin',
        isActive: true,
        phoneVerifiedAt: new Date(),
        authProviders: ['phone'],
      });

      console.log('New ADMIN account successfully created.');
    }

    console.log('Admin phone:', user.phone);
    console.log('Admin role:', user.role);
  } catch (error) {
    console.error('Admin setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();