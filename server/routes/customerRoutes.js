import { Router } from 'express';

import {
  getAdminCustomers,
  getAdminCustomer,
} from '../controllers/customerController.js';

import { protect } from '../middleware/auth.js';
import admin from '../middleware/admin.js';

const router = Router();

router.use(protect, admin);

router.get('/admin', getAdminCustomers);
router.get('/admin/:id', getAdminCustomer);

export default router;