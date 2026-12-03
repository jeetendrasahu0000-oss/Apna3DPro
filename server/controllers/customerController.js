import mongoose from 'mongoose';
import User from '../models/User.js';

export async function getAdminCustomers(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const search = String(req.query.search || '').trim();

    const filter = { role: 'customer' };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const [customers, total, active, google, phone] =
      await Promise.all([
        User.find(filter)
          .select('-password -googleId -savedPaymentMethods')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),

        User.countDocuments(filter),
        User.countDocuments({ ...filter, isActive: true }),
        User.countDocuments({
          ...filter,
          authProviders: 'google',
        }),
        User.countDocuments({
          ...filter,
          authProviders: 'phone',
        }),
      ]);

    res.json({
      success: true,
      customers,
      total,
      page,
      pages: Math.ceil(total / limit),
      stats: {
        total,
        active,
        google,
        phone,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminCustomer(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer ID.',
      });
    }

    const customer = await User.findOne({
      _id: id,
      role: 'customer',
    })
      .select('-password -googleId -savedPaymentMethods')
      .lean();

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found.',
      });
    }

    res.json({
      success: true,
      customer,
    });
  } catch (error) {
    next(error);
  }
}