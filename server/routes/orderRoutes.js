import { Router } from "express";

import {
  createOrder,
  createShippingQuote,
  getMyOrders,
  getOrder,
  downloadChallan,
  getAllOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";

import {
  protect,
  optionalProtect,
  admin,
} from "../middleware/auth.js";

const r = Router();

// ---------------------------------------------
// SHIPPING QUOTE
// Guest + Logged-in customer
// ---------------------------------------------

r.post("/shipping-quote", createShippingQuote);

// ---------------------------------------------
// CREATE ORDER
// Guest + Logged-in customer
// ---------------------------------------------

r.post("/", optionalProtect, createOrder);

// ---------------------------------------------
// CUSTOMER MY ORDERS
// Login required
// ---------------------------------------------

r.get("/my", protect, getMyOrders);

// ---------------------------------------------
// ADMIN ORDERS
// Admin access required
// ---------------------------------------------

r.get("/", protect, admin, getAllOrders);

r.put("/:id/status", protect, admin, updateOrderStatus);

// ---------------------------------------------
// SINGLE ORDER DETAILS
// Guest token OR registered customer
// ---------------------------------------------

r.get("/:id", optionalProtect, getOrder);

// ---------------------------------------------
// DOWNLOAD CHALLAN
// Guest token OR registered customer
// ---------------------------------------------

r.get("/:id/challan", optionalProtect, downloadChallan);

export default r;