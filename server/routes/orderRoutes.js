import { Router } from 'express';

import {
  createOrder,
  createShippingQuote,
  getMyOrders,
  getOrder,
  downloadChallan,
  getAllOrders,
  updateOrderStatus,
} from '../controllers/orderController.js';

import { protect } from '../middleware/auth.js';
import admin from '../middleware/admin.js';

const r = Router();

// All order routes require login
r.use(protect);

// Shipping quote
r.post('/shipping-quote', createShippingQuote);

// Create order
r.post('/', createOrder);

// Customer orders
r.get('/my', getMyOrders);

// Admin orders
r.get('/', admin, getAllOrders);

// Single order
r.get('/:id', getOrder);

// Download challan
r.get('/:id/challan', downloadChallan);

// Admin update order status
r.put('/:id/status', admin, updateOrderStatus);

export default r;