# ShopEZ — Complete E-Commerce & Inventory Management Platform

ShopEZ is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) e-commerce, multi-vendor inventory management, and OTP-verified delivery platform supporting four distinct roles: **Customer**, **Seller**, **Administrator**, and **Delivery Partner**.

---

## Core Architecture & Features

### 1. Security & Authentication
- **JWT + bcrypt** password hashing (12 salt rounds) with Bearer token and `httpOnly` cookie support.
- **Role-Based Access Control (RBAC)**: Strict route protection for `customer`, `seller`, `admin`, and `delivery`.
- **Protected Admin Bootstrap**: Public registration blocks `role: "admin"`. The initial administrator account is created via `ADMIN_*` environment variables or `npm run seed:admin`.
- **Hardened Middleware**: `helmet`, `cors`, `express-rate-limit`, recursive NoSQL injection sanitizer, `express-validator`, Multer MIME & 5MB file size restrictions, and Razorpay HMAC-SHA256 payment signature verification.

### 2. Customer Storefront & Shopping
- Dynamic Homepage (hero banners, category grid, featured, trending, best-selling, new arrivals, active coupon offers).
- Product Catalog with search, category/brand/price/rating filters, sorting, and pagination.
- Product Details with image gallery, variant selection (size/color), live stock indicator, verified-purchase reviews, and related products.
- Persistent MongoDB Cart & Wishlist, coupon calculation, stock validation, and Checkout (COD & optional Razorpay).
- Order Tracking timeline, Customer Delivery OTP display, eligible order cancellation, return requests, and downloadable **PDF Tax Invoices** (`pdfkit`).

### 3. Seller Portal
- Dashboard with Recharts sales/earnings analytics and low-stock alerts.
- Product Management with multi-image uploads (Cloudinary or local `/uploads` fallback), variants, pricing, and discounts.
- Inventory Management with minimum stock level, reorder points, manual adjustments, and immutable `InventoryLog` audit history.
- Order Fulfillment (`accepted` → `processing` → `packed` → `ready_for_dispatch`) and Return moderation.
- Earnings, Commission deductions, and Payout withdrawal requests.
- **Admin Approval Gate**: Newly registered sellers cannot list or sell products until approved by an Administrator.

### 4. Administrator Control Center
- Real-time platform metrics, Recharts revenue & order charts, and recent activity feeds.
- User activation/deactivation, Seller approval/rejection/suspension, Delivery Partner verification.
- Product moderation, Category & Brand CRUD.
- Order management, Delivery Partner assignment, Return & Refund processing.
- Financial configuration (default commission %, delivery charge, free delivery threshold) and Payout processing.
- Homepage Banner CRUD, Coupon CRUD, Notification broadcasting, and Daily/Weekly/Monthly/Annual Reports.

### 5. Delivery Partner Portal
- Scoped access to only assigned deliveries and return pickups.
- Availability toggle and vehicle details.
- Delivery progression (`accepted` → `picked_up` → `out_for_delivery`) and **6-digit OTP verification** to complete delivery, settle COD payment, and unlock seller commissions.

---

## Project Structure

```
shopez/
├── backend/
│   ├── config/          # MongoDB & Cloudinary configuration
│   ├── controllers/     # Route controllers per domain
│   ├── middleware/      # Auth, RBAC, Multer upload, validation, sanitization, errors
│   ├── models/          # 22 Mongoose schemas with indexes and constraints
│   ├── routes/          # Express REST API routers
│   ├── services/        # Atomic inventory, order lifecycle, notifications, settings
│   ├── tests/           # Supertest + Jest integration test suite
│   ├── uploads/         # Local fallback storage when Cloudinary is unconfigured
│   ├── utils/           # AppError, asyncHandler, PDF invoice, seedAdmin, seedDemo
│   ├── validators/      # express-validator chains
│   ├── app.js           # Express application setup
│   └── server.js        # Server entrypoint
├── frontend/
│   ├── public/          # SPA deployment redirects
│   ├── src/
│   │   ├── components/  # Navbar, Footer, ProductCard, StatusBadge, SkeletonCard, etc.
│   │   ├── context/     # AuthContext & CartContext
│   │   ├── layouts/     # MainLayout & DashboardLayout
│   │   ├── pages/       # auth/, customer/, seller/, admin/, delivery/
│   │   ├── routes/      # AppRoutes with ProtectedRoute guards
│   │   ├── services/    # Axios API client
│   │   ├── styles/      # Navy/Purple/White theme CSS
│   │   └── utils/       # Currency, date, image & role formatters
│   └── vercel.json      # Vercel SPA rewrite rules
└── README.md
```

---

## Local Setup Instructions

### Prerequisites
- Node.js `v18+` (tested on `v26.14.0`)
- MongoDB Atlas URI or local MongoDB instance (or `USE_MEMORY_DB=true` for local testing without installing MongoDB)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```
Edit `backend/.env` and set your `MONGO_URI`, `JWT_SECRET`, and `ADMIN_*` credentials.

Bootstrap the initial Administrator account:
```bash
npm run seed:admin
```
*(Optional)* Seed sample categories, brands, products, banners, coupons, and demo accounts:
```bash
npm run seed:demo
```

Start the backend API server:
```bash
npm run dev
```
The API runs at `http://localhost:5000`.

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
The frontend runs at `http://localhost:5173` and proxies `/api` and `/uploads` to `http://localhost:5000`.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description |
|---|---|
| `NODE_ENV` | `development` \| `production` \| `test` |
| `PORT` | Backend HTTP port (default `5000`) |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated (e.g. `https://shopez.vercel.app`) |
| `MONGO_URI` | MongoDB connection string |
| `USE_MEMORY_DB` | Set `true` only for local dev/testing without MongoDB installed |
| `JWT_SECRET` | Strong random secret (min 32 characters) |
| `JWT_EXPIRE` | JWT lifetime (e.g. `7d`) |
| `ADMIN_NAME` | Initial administrator full name |
| `ADMIN_EMAIL` | Initial administrator email |
| `ADMIN_PHONE` | Initial administrator phone |
| `ADMIN_PASSWORD` | Initial administrator password |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Optional Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional Cloudinary API secret |
| `RAZORPAY_KEY_ID` | Optional Razorpay key ID for online payments |
| `RAZORPAY_KEY_SECRET` | Optional Razorpay key secret for HMAC verification |

### Frontend (`frontend/.env`)
| Variable | Description |
|---|---|
| `VITE_API_URL` | Production backend API base URL (e.g. `https://shopez-api.onrender.com/api`) |
| `VITE_RAZORPAY_KEY_ID` | Optional public Razorpay key ID |

---

## API Endpoint Reference

| Group | Base Path | Purpose |
|---|---|---|
| Auth | `/api/auth` | Register, login, logout, profile, password change/reset |
| Users | `/api/users/addresses` | Customer delivery address CRUD |
| Catalog | `/api/categories`, `/api/brands`, `/api/banners`, `/api/coupons` | Public catalog metadata & coupons |
| Products | `/api/products` | Storefront home feed, filtered search, details, reviews |
| Cart | `/api/cart` | Persistent cart items & coupon application |
| Wishlist | `/api/wishlist` | Persistent wishlist & move-to-cart |
| Orders | `/api/orders` | Order placement, history, details, cancel, return, PDF invoice |
| Payments | `/api/payments` | Gateway config, Razorpay order creation & HMAC verification |
| Seller | `/api/sellers` (alias `/api/seller`) | Dashboard, products, inventory logs, orders, returns, earnings, payouts |
| Admin | `/api/admin` | Users, sellers, delivery partners, catalog, orders, inventory, finance, reports |
| Delivery | `/api/delivery` | Dashboard, availability, assignments, status updates, OTP verification |
| Notifications | `/api/notifications` | In-app notifications & read status |

---

## Testing

Run the Supertest + Jest end-to-end backend API test suite:
```bash
cd backend
npm test
```

---

## Deployment Guide

### Database (MongoDB Atlas)
1. Create a free/production cluster on MongoDB Atlas and whitelist your backend host IP (or `0.0.0.0/0` with strong credentials).
2. Copy the connection string into `MONGO_URI`.

### Backend (Render / Railway / Node Host)
1. Root directory: `backend`
2. Build command: `npm install`
3. Start command: `npm start`
4. Configure all production environment variables (`NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `ADMIN_*`, `CLOUDINARY_*`, and optionally `RAZORPAY_*`).

### Frontend (Vercel / Netlify)
1. Root directory: `frontend`
2. Build command: `npm run build`
3. Output directory: `dist`
4. Set `VITE_API_URL` to your deployed backend `/api` URL.
5. `vercel.json` and `public/_redirects` are preconfigured for SPA routing.
