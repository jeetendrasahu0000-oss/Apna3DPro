import { Router } from 'express';
import { getPosts, getPost, createPost, updatePost, deletePost } from '../controllers/blogController.js';
import { protect } from '../middleware/auth.js';
import admin from '../middleware/admin.js';

const r = Router();
r.get('/', getPosts);
r.get('/:slug', getPost);
r.post('/', protect, admin, createPost);
r.put('/:id', protect, admin, updatePost);
r.delete('/:id', protect, admin, deletePost);
export default r;
