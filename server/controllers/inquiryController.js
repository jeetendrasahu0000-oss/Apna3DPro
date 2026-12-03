import Inquiry from '../models/Inquiry.js';
import HttpError from '../utils/httpError.js';
import asyncHandler from '../utils/asyncHandler.js';

// POST /api/inquiries  (public: contact form / bulk quote)
export const createInquiry = asyncHandler(async (req, res) => {
  const { name, phone, email, message } = req.body;
  const inquiry = await Inquiry.create({ name, phone, email, message });
  res.status(201).json({ message: 'Thanks! We will contact you shortly.', id: inquiry._id });
});

// GET /api/inquiries  (admin)
export const getInquiries = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const inquiries = await Inquiry.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ inquiries });
});

// PUT /api/inquiries/:id  (admin)
export const updateInquiry = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!inquiry) throw new HttpError(404, 'Inquiry not found');
  res.json({ inquiry });
});

// DELETE /api/inquiries/:id  (admin)
export const deleteInquiry = asyncHandler(async (req, res) => {
  const inquiry = await Inquiry.findByIdAndDelete(req.params.id);
  if (!inquiry) throw new HttpError(404, 'Inquiry not found');
  res.json({ message: 'Deleted' });
});
