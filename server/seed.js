
// npm run seed -> creates the admin user + sample products
import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Product from './models/Product.js';

const COLORS = [
  { name: 'Black', slug: 'black', hex: '#111111' },
  { name: 'Teal', slug: 'teal', hex: '#3f8a76' },
  { name: 'Red', slug: 'red', hex: '#c8001a' },
  { name: 'Cream', slug: 'cream', hex: '#e9e2cf' },
  { name: 'Brown', slug: 'brown', hex: '#3b2a20' },
  { name: 'Camel', slug: 'camel', hex: '#a98458' },
];

const mk = (slug, name, category, type, price, extra = {}) => ({
  slug,
  name,
  category,
  type,
  pricePerPiece: price,
  moq: 12,
  stock: 500,
  colors: COLORS.map((color) => ({
    ...color,
    images: { front: '', back: '' },
  })),
  ...extra,
});

const PRODUCTS = [
  mk('cherry-zip-hoodie', 'Cherry Blossom Zip Hoodie', 'hoodie', 'hoodie', 640),
  mk('script-hoodie', 'Embroidered Script Hoodie', 'hoodie', 'hoodie', 620, {
    isBestSeller: true,
  }),
  mk('varsity-hoodie', 'Varsity Colorblock Hoodie', 'hoodie', 'hoodie', 690),
  mk('script-logo-tee', 'Script Logo T-Shirt', 'tshirt', 'tshirt', 280, {
    isBestSeller: true,
    isFeatured: true,
  }),
  mk('garden-sweatshirt', 'Garden Print Sweatshirt', 'sweatshirt', 'sweatshirt', 520),
  mk('saints-tears-tee', 'Saints Tears Graphic T-Shirt', 'tshirt', 'tshirt', 310, {
    isBestSeller: true,
  }),
  mk('colorblock-hoodie', 'Colorblock Hoodie', 'hoodie', 'hoodie', 660),
  mk('photo-print-tee', 'Photo Print T-Shirt', 'tshirt', 'tshirt', 295),
  mk('rust-hoodie', 'Rust Pullover Hoodie', 'hoodie', 'hoodie', 630),
  mk('floral-sweatshirt', 'Floral Sleeve Sweatshirt', 'sweatshirt', 'sweatshirt', 540),
  mk('script-track-pants', 'Script Track Pants', 'lower-trackpants', 'pants', 410),
];

async function run() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is missing in server/.env');
    }

    await mongoose.connect(process.env.MONGO_URI);

    const email = (
      process.env.ADMIN_EMAIL || 'admin@apnamenswear.shop'
    ).trim().toLowerCase();

    let admin = await User.findOne({ email });

    if (!admin) {
      admin = await User.create({
        name: process.env.ADMIN_NAME || 'Admin',
        email,
        password: process.env.ADMIN_PASSWORD,
        role: 'admin',
        authProviders: ['password'],
        isActive: true,
      });

      console.log(`Admin created: ${email}`);
    } else {
      console.log(`Admin already exists: ${email}`);
    }

    for (const product of PRODUCTS) {
      await Product.updateOne(
        { slug: product.slug },
        { $setOnInsert: product },
        { upsert: true }
      );
    }

    console.log(`Products ensured: ${PRODUCTS.length}`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exitCode = 1;
});
