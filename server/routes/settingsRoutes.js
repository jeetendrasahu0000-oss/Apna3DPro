import { Router } from 'express';

import {
  getSettings,
  updateSettings,
} from '../controllers/settingsController.js';

import { protect } from '../middleware/auth.js';
import admin from '../middleware/admin.js';

const router = Router();

router.use(protect, admin);

router.get('/', getSettings);
router.put('/', updateSettings);

export default router;