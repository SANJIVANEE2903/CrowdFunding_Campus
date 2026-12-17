# CampusCause

**Where student dreams find support.**

CampusCause is a student crowdfunding platform built to connect verified university and college students with donors, alumni, and organizations supporting tuition, academic research, engineering prototypes, technical competitions, and educational emergencies.

---

## Key Capabilities

- **Editorial Discovery & Transparency**: Search and filter verified campaigns by category, institution, location, and funding progress, with clear separation of raised, processed, and disbursed funds alongside itemized budgets and milestone updates.
- **Role-Based Portals**:
  - **Student Dashboard**: 5-step campaign creation wizard (basic info, academic details, budget breakdown, document validation, preview/submit), progress updates, funding charts, and donor notifications.
  - **Donor Dashboard**: Contribution history, anonymous donation controls, saved campaigns, student milestone updates, and downloadable verification receipts.
  - **Administrator Console**: Student and campaign verification queue, rejection/suspension workflows, payment transaction ledger, CSV exports, category management, and audit logs.
- **Authentication & Access Control**: Email/password registration and login, email verification, password recovery, Google Sign-In via Firebase Authentication, and server-verified role enforcement.
- **Payment Processing (Test Mode)**: Server-side Razorpay order creation, HMAC-SHA256 payment signature verification, duplicate payment protection, failed-payment tracking, and webhook verification (live payments remain disabled until merchant onboarding).
- **AI Assistance**: Server-side Gemini integration for campaign writing guidance and donor cause matching without automating document verification or approval decisions.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Recharts, Lucide Icons, `qrcode.react`
- **Backend**: Node.js, Express.js, Zod validation, `express-rate-limit`, OpenAPI 3.0 documentation (`/api/docs`)
- **Database & ORM**: PostgreSQL (Cloud SQL) with Drizzle ORM (`src/db/schema.ts`)
- **Authentication & AI**: Firebase Auth / Firebase Admin SDK, `@google/genai`

---

## Project Structure

```text
├── server.ts                  # Express server & Vite middleware entry point
├── src/
│   ├── App.tsx                # SPA router and role-protected routes
│   ├── components/            # Reusable UI (Navbar, Footer, CampaignCard, Checkout Modal)
│   ├── context/               # Authentication state provider
│   ├── db/                    # Drizzle schema, DB pool, and demonstration data seeder
│   ├── layouts/               # Public and dashboard workspace layouts
│   ├── lib/                   # Firebase client & Firebase Admin initialization
│   ├── pages/                 # Landing, Explore, Campaign Details, Auth, Dashboards
│   ├── server/                # Express API routes, auth, Razorpay test, Gemini, OpenAPI
│   ├── services/              # API client
│   ├── types/                 # Shared TypeScript interfaces
│   └── utils/                 # Formatting helpers
├── index.html
├── package.json
└── .env.example
```

---

## Getting Started

### 1. Prerequisites

- **Node.js** `>= 20`
- **PostgreSQL** database (Cloud SQL or local PostgreSQL instance)
- **Firebase project** (`firebase-applet-config.json` in the repository root for Google Sign-In and token verification)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and populate the required runtime variables:

```bash
cp .env.example .env
```

Set the following values in `.env` (or your hosting secret manager):

- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` — PostgreSQL runtime connection parameters
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` — PostgreSQL credentials used by Drizzle Kit for schema pushes
- `GEMINI_API_KEY` — Gemini API key for server-side writing and discovery assistants
- `APP_URL` — Public application URL
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` *(optional)* — Razorpay Test Mode keys (`rzp_test_*`). When omitted, the built-in Razorpay test sandbox handles order creation and HMAC verification.
- `ADMIN_BOOTSTRAP_EMAIL` *(optional)* — Email address automatically granted the `admin` role upon sign-in or registration

### 4. Push the Database Schema

Apply the normalized 16-table PostgreSQL schema with Drizzle Kit:

```bash
npx drizzle-kit push --config=src/db/drizzle.config.ts --force
```

> Demonstration categories, institutions, and sample campaigns labeled **Sample Data** are seeded automatically on the first API request if the database is empty.

### 5. Run the Development Server

```bash
npm run dev
```

The application and API server start on **http://localhost:3000** (`0.0.0.0:3000`).  
API reference documentation is available at **http://localhost:3000/api/docs** (`/api/openapi.json`).

### 6. Type-Check, Build, and Run in Production

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```
