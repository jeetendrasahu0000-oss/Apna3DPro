
import jwt from 'jsonwebtoken';

const isProd = process.env.NODE_ENV === 'production';

const getTokenExpiry = () => process.env.JWT_EXPIRES_IN || '7d';

export function signToken(id) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    { id: String(id) },
    process.env.JWT_SECRET,
    { expiresIn: getTokenExpiry() }
  );
}

export function sendToken(res, user, status = 200) {
  const token = signToken(user._id);

  res.cookie('token', token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });

  res.status(status).json({
    success: true,
    token,
    user,
  });
}
