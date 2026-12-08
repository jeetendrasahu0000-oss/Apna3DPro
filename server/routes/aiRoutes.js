import express from 'express';

import { chatWithAI } from '../controllers/aiController.js';

import {
  optionalProtect,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Guest + logged-in customer
router.post(
  '/chat',
  optionalProtect,
  chatWithAI
);

export default router;