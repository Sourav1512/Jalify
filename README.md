# Jalify — Internship Recruitment & Online Aptitude Assessment Platform

**Tagline:** *Learn. Build. Grow.*

Jalify is a full-stack MERN (MongoDB, Express, React, Node.js) internship recruitment and online aptitude assessment platform featuring candidate onboarding, multi-step applications, private document storage, Razorpay ₹29 assessment fee verification (plus an accessible fee-waiver workflow), a 40-question randomized aptitude examination engine, a role-protected Admin Console, Nodemailer notifications, and ExcelJS multi-sheet reporting.

---

## Key Features

### Public Website & Transparency
- Responsive light-theme interface (`#FFFFFF`, `#F7F8FA`, `#315EAA` accent, Inter typography)
- Database-driven Internship Programs (`Web Development Intern`, `App Development Intern`, `Digital Marketing Intern`)
- Explicit pre-application disclosure: **3 months**, **Remote**, **Unpaid internship**, **₹29 aptitude assessment fee** (with accessible fee-waiver option), and **no guaranteed full-time employment**
- 8-step selection workflow, FAQs, Contact Inquiry persistence, and Legal Policy pages (marked for pre-launch legal review)

### Candidate Portal & Application System
- Secure HTTP-only cookie JWT authentication (`bcryptjs` password hashing, mandatory candidate email verification before protected features, password reset)
- 5-step application wizard with progress tracking:
  1. Personal Information
  2. Educational Information (validated against admin-configured eligible qualifications)
  3. Professional Information (conditional GitHub requirement for technical roles)
  4. Document Upload (PDF magic-byte verification, max 5 MB, private non-public storage)
  5. Declaration & Consent (with timestamp & policy version logging + optional fee waiver request)
- Unique `JLF-YYYY-XXXXXX` application ID generation and duplicate active application prevention
- Candidate Dashboard with live 7-stage progress tracker, notifications, payment history, and results

### Razorpay Payment Gateway (Test Mode Ready)
- Server-side ₹29 order creation (`POST /api/payments/create-order`)
- Cryptographic HMAC-SHA256 signature verification plus a server-side Razorpay payment status, amount, currency, and order check
- Idempotent webhook handler (`POST /api/payments/webhook`) with a separate `RAZORPAY_WEBHOOK_SECRET` and duplicate event protection
- Optional development/test simulator, enabled only with `PAYMENT_SIMULATOR_ENABLED=true`; simulator outcomes are never treated as payments and never unlock assessments

### Online Aptitude Assessment Engine
- 40 MCQs across 4 sections (Quantitative Aptitude, Logical Reasoning, Verbal Ability, Analytical Reasoning — 10 each)
- 60-minute server-authoritative timer (`expiresAt` stored on server)
- Randomized question selection & per-question shuffled option order
- `correctOptionIndex` is stored with `select: false` on MongoDB and never sent in candidate payloads
- Auto-save, refresh/network recovery, 5-state question palette, automatic submission on expiry, and server-side scoring

### Secure Admin Console & Reporting
- Role-protected `/api/admin/*` routes (`requireRole('admin')`)
- Live MongoDB-driven analytics & Recharts visualizations
- Candidate & Application review, status updates, interview scheduling, internal notes, and fee-waiver approvals
- Question Bank CRUD + active section sufficiency checks
- Multi-worksheet Excel exports via **ExcelJS** (`Candidates`, `Applications`, `Payments`, `Aptitude Results`, `Shortlisted Candidates`, `Final Selection`)

---

## Project Structure

```text
jalify/
├── client/                  # React + Vite + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── components/ui/   # Design system primitives (Button, Card, Input, Badge, Modal, Alert)
│   │   ├── context/         # AuthContext, PublicConfigContext
│   │   ├── layouts/         # PublicLayout, DashboardLayout
│   │   ├── pages/           # Landing, Legal, Auth, Candidate, Assessment, Admin pages
│   │   ├── routes/          # ProtectedRoute role guards
│   │   ├── services/        # Axios API client
│   │   └── test/            # Vitest + React Testing Library tests
├── server/                  # Node.js + Express + Mongoose API
│   ├── src/
│   │   ├── config/          # Environment & MongoDB connection (with optional in-memory fallback)
│   │   ├── controllers/     # Auth, Public, Application, Candidate, Payment, Assessment, Admin
│   │   ├── jobs/            # seedData.js, seed.js, bootstrapAdmin.js
│   │   ├── middleware/      # Auth, Zod validation, Multer upload, Rate limiting, Error handler
│   │   ├── models/          # 12 Mongoose schemas with indexes & constraints
│   │   ├── routes/          # Modular Express routers
│   │   ├── services/        # Payment, Assessment, ExcelJS, Email, Storage, Audit, Notifications
│   │   ├── utils/           # Crypto helpers, AppError
│   │   └── validators/      # Zod request schemas
│   ├── storage/uploads/     # Private candidate document storage (never exposed statically)
│   └── tests/               # Vitest + Supertest integration tests
├── shared/                  # Shared Jalify branding tokens & recruitment constants
├── docs/                    # Production deployment checklist
├── .env.example             # Complete environment template
├── IMPLEMENTATION_STATUS.md # Phase-by-phase build log
└── package.json             # Root helper scripts
```

---

## Setup & Installation

### 1. Prerequisites
- Node.js 20.19+ (verified on Node `v26.13.1`)
- MongoDB 7+ (local `mongod` or MongoDB Atlas URI; for local evaluation without `mongod`, you can set `USE_IN_MEMORY_DB=true` in `server/.env`)

### 2. Install Dependencies
```bash
npm run install:all
```
*(On Windows PowerShell if `npm.ps1` execution policy is restricted, run `npm.cmd run install:all`.)*

### 3. Configure Environment Variables
Copy `.env.example` to `server/.env` and fill in your credentials:
- `MONGODB_URI`: MongoDB connection string (or `USE_IN_MEMORY_DB=true` for temporary local evaluation)
- `JWT_SECRET`: Long random string (32+ chars)
- `CLIENT_URL`: Frontend origin used for CORS and verification links (`http://localhost:5173` locally)
- `VITE_API_BASE_URL`: Optional local API override; local development can omit it and use the Vite `/api` proxy. Production uses the Vercel same-origin `/api` proxy to Render and does not require this variable.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: Razorpay Test Mode keys (`rzp_test_...`)
- `PAYMENT_SIMULATOR_ENABLED`: Keep `false` when using Razorpay. Set `true` only for local development/test without gateway credentials.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM_ADDRESS`: Gmail SMTP settings; `EMAIL_FROM_NAME` optionally controls the sender display name. Delivery is simulated when SMTP is unconfigured outside production. Gmail SMTP is for personal testing only and is not production-delivery verification.
- `STORAGE_DRIVER`: Use `local` for development and `s3` with bucket, region, and credentials for production document storage
- `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`: Used only by the admin bootstrap script

### Razorpay Test-Mode Setup
1. In the Razorpay Dashboard, enable Test Mode and create an API key pair. Put the `rzp_test_...` Key ID and its Key Secret in `server/.env`.
2. Keep `PAYMENT_SIMULATOR_ENABLED=false` when using the Razorpay test gateway. Never put the Key Secret in Vite/client variables.
3. Configure a webhook in the Dashboard for `payment.created`, `payment.authorized`, `payment.captured`, `payment.failed`, and `order.paid`. Set its signing secret separately as `RAZORPAY_WEBHOOK_SECRET`.
4. Point the webhook to `https://<public-api-host>/api/payments/webhook`; local testing requires a secure public tunnel to port 5000. Use the same webhook secret in both Dashboard and server configuration.
5. To test the UI without contacting Razorpay, remove the gateway credentials and explicitly set `PAYMENT_SIMULATOR_ENABLED=true` only in development/test. Simulated outcomes are stored as `simulated` or `failed`, never as paid, and do not unlock an assessment.

### 4. Seed Initial Data & Create First Admin Account
```bash
# Seed the 3 internship programs, active drive, and 60-question aptitude bank
npm run seed

# Create or update the first Admin user using ADMIN_BOOTSTRAP_* env vars
npm run bootstrap:admin
```

### 5. Run Locally
```bash
# Terminal 1: Start Express API (port 5000)
npm run dev:server

# Terminal 2: Start Vite React app (port 5173)
npm run dev:client
```

---

## Testing

```bash
# Run backend Vitest + Supertest integration suite
npm run test:server

# Run frontend Vitest + React Testing Library suite
npm run test:client

# Build frontend for production
npm run build:client
```
