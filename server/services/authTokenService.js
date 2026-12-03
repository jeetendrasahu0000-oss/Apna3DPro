import jwt from 'jsonwebtoken';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured in environment');
  }

  return secret;
}

function getExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '7d';
}

// GENERATE LOGIN TOKEN
export function generateAuthToken(user) {
  if (!user || !user._id) {
    throw new Error('Valid user is required to generate token');
  }

  const payload = {
    id: user._id.toString(),
    role: user.role || 'customer',
  };

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: getExpiresIn(),
    issuer: 'apna-mens-wear',
    audience: 'apna-mens-wear-users',
  });
}

// VERIFY LOGIN TOKEN
export function verifyAuthToken(token) {
  if (!token) {
    throw new Error('Authentication token is required');
  }

  return jwt.verify(token, getJwtSecret(), {
    issuer: 'apna-mens-wear',
    audience: 'apna-mens-wear-users',
  });
}

// DECODE TOKEN WITHOUT VERIFYING
// Debugging only. Never use this for authorization.
export function decodeAuthToken(token) {
  if (!token) {
    return null;
  }

  return jwt.decode(token);
}