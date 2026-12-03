import { Router } from 'express';
import {
  createOrder,
  getMyOrders,
  getOrder,
  downloadChallan,
  getAllOrders,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { protect } from '../middleware/auth.js';
import admin from '../middleware/admin.js';

const r = Router();
r.use(protect);
r.post('/', createOrder);
r.get('/my', getMyOrders); // keep above '/:id'
r.get('/', admin, getAllOrders);
r.get('/:id', getOrder);
r.get('/:id/challan', downloadChallan);
r.put('/:id/status', admin, updateOrderStatus);
export default r;
