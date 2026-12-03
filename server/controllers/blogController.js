import Blog from '../models/Blog.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';

// GET /api/blog
export const getPosts = asyncHandler(async (_req, res) => {
  const posts = await Blog.find({ isPublished: true }).select('-content').sort({ createdAt: -1 });
  res.json({ posts });
});

// GET /api/blog/:slug
export const getPost = asyncHandler(async (req, res) => {
  const post = await Blog.findOne({ slug: req.params.slug, isPublished: true });
  if (!post) throw new HttpError(404, 'Post not found');
  res.json({ post });
});

// POST /api/blog  (admin)
export const createPost = asyncHandler(async (req, res) => {
  const post = await Blog.create(req.body);
  res.status(201).json({ post });
});

// PUT /api/blog/:id  (admin)
export const updatePost = asyncHandler(async (req, res) => {
  const post = await Blog.findById(req.params.id);
  if (!post) throw new HttpError(404, 'Post not found');
  Object.assign(post, req.body);
  await post.save();
  res.json({ post });
});

// DELETE /api/blog/:id  (admin)
export const deletePost = asyncHandler(async (req, res) => {
  const post = await Blog.findByIdAndDelete(req.params.id);
  if (!post) throw new HttpError(404, 'Post not found');
  res.json({ message: 'Deleted' });
});
