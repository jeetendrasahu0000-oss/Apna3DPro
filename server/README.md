# Kapstich API (Express + MongoDB)

## Run
```bash
cd server
npm install
cp .env.example .env      # fill MONGO_URI, JWT_SECRET (+ Cloudinary / Razorpay when ready)
npm run seed              # admin user + 11 sample products
npm run dev               # http://localhost:5000/api/health
```
Client dev: add to `client/vite.config.js`
```js
server: { port: 5173, proxy: { '/api': 'http://localhost:5000' } }
```
(then call `/api/...` from React with `credentials: 'include'` or a Bearer token).

## Endpoints
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | /api/auth/register | public | always creates a `buyer` |
| POST | /api/auth/login | public | sets httpOnly cookie + returns `token` |
| POST | /api/auth/logout | public | |
| GET | /api/auth/me | user | |
| PUT | /api/auth/profile | user | name, phone, businessName, gstNumber, password |
| GET | /api/products | public | `?cat=hoodie&q=&bestSeller=true&page=&limit=&sort=price_asc|price_desc|newest` |
| GET | /api/products/best-sellers | public | |
| GET | /api/products/:slug | public | |
| POST | /api/products | admin | |
| PUT | /api/products/:id | admin | |
| DELETE | /api/products/:id | admin | soft delete (isActive=false) |
| POST | /api/products/:id/images | admin | multipart: `image`, `view`=front/back/side, `colorSlug` |
| POST | /api/orders | user | see below |
| GET | /api/orders/my | user | |
| GET | /api/orders/:id | owner/admin | |
| GET | /api/orders/:id/challan | owner/admin | GST challan PDF |
| GET | /api/orders | admin | `?status=placed&page=` |
| PUT | /api/orders/:id/status | admin | placed/confirmed/processing/shipped/delivered/cancelled |
| POST | /api/payment/create | user | `{orderId}` -> Razorpay order |
| POST | /api/payment/verify | user | checks Razorpay signature, marks paid |
| POST | /api/inquiries | public | contact / bulk quote (rate limited) |
| GET/PUT/DELETE | /api/inquiries(/:id) | admin | |
| GET | /api/blog, /api/blog/:slug | public | |
| POST/PUT/DELETE | /api/blog(/:id) | admin | |

### Create order body
```json
{
  "items": [
    { "productId": "<mongo id>", "colorSlug": "black",
      "sizeBreakup": { "S": 6, "M": 12, "L": 6, "XL": 0, "XXL": 0 } }
  ],
  "shippingAddress": { "fullName": "", "phone": "", "line1": "", "city": "", "state": "", "pincode": "" },
  "gstNumber": "03ABCDE1234F1Z5",
  "notes": ""
}
```
- Price is read from the database, never from the client.
- Total pieces per line must be >= the product's `moq`.
- GST: 5% up to Rs.1000/piece, 12% above (apparel slab) - confirm with your CA.

### Payment flow (React)
1. `POST /api/orders` -> `order._id`
2. `POST /api/payment/create {orderId}` -> open Razorpay Checkout with `keyId`, `razorpayOrderId`, `amount`
3. On success `POST /api/payment/verify` with the three Razorpay fields + `orderId`

## Folder structure
```
server/
├── app.js  server.js  seed.js
├── config/      db.js, cloudinary.js
├── models/      User, Product, Order, Blog, Inquiry
├── controllers/ auth, product, order, payment, inquiry, blog
├── routes/
├── middleware/  auth, admin, upload, errorHandler
└── utils/       generateToken, generateChallan, razorpay, asyncHandler, httpError
```

## Deploy (Render)
Build: `npm install` - Start: `npm start` - set all `.env` vars, `NODE_ENV=production`,
`CLIENT_URL=https://<your-vercel-domain>`.
