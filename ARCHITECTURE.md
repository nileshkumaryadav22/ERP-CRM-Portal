# System Architecture Guide

This document describes the architectural layout, core patterns, and operational flow logic used in the Mini ERP + CRM Portal.

---

## 1. Directory Structure & Layouts
The portal is structured as a decoupled monorepo containing two main code areas:
*   **`/backend`**: Houses the API layer, Prisma schema definitions, seeds, and unit/integration tests.
*   **`/frontend`**: Houses the React single-page application built on Vite, configured with modular CSS.

---

## 2. Backend Layer Separation of Concerns
The backend uses a standard clean-layered architecture:

```
┌─────────────────────────────────────────────────────────────┐
│                       Express Router                        │
│          Handles HTTP route mapping and parameters           │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     Zod Schema Parser                       │
│       Intercepts and validates incoming payload shapes      │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 Role Authorization Middleware                │
│       Evaluates JWT roles against restricted endpoints      │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     Controller Action                       │
│        Deserializes inputs and triggers transactions        │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     Prisma Data Layer                       │
│        Connects to PostgreSQL and locks rows FOR UPDATE     │
└─────────────────────────────────────────────────────────────┘
```

### Key Components
1.  **Authentication Middleware**: Decodes and verifies Access Token signatures. Checks database user records to ensure they are active before passing execution.
2.  **Central Error Boundary**: Standardizes error models and masks sensitive database constraint messages or call stacks in production settings.

---

## 3. Database Integrity & Concurrency Controls
The portal manages inventory quantities and dispatches using transactions.

### Challan Confirmation Flow (ACID Transaction)
```
  Verify status is DRAFT
           │
           ▼
  Open Database Transaction
           │
           ▼
  Lock Stock Rows (SELECT ... FOR UPDATE)
           │
           ▼
  Check stock sufficiency for EVERY item
           ├── [FAIL] ──► Abort & ROLLBACK (throws HTTP 409)
           └── [PASS] ──► Deduct inventory stock counts
                               │
                               ▼
                         Write StockMovement OUT logs
                               │
                               ▼
                         Snapshot Product values
                               │
                               ▼
                         Mark status as CONFIRMED
                               │
                               ▼
                         Commit Transaction
```

*   **Row-Level Locking**: When confirming a Challan, a PostgreSQL raw query `SELECT id, quantity FROM stock WHERE product_id = $1::uuid AND warehouse_id = $2::uuid FOR UPDATE` is executed. This forces concurrent threads attempting to confirm challans on the same inventory to wait, eliminating double-allocation bugs.
*   **Rollback Safety**: The entire cycle runs within a single database transaction block. If a single product in a challan with 20 items has insufficient stock, the transaction throws an error, rolling back all deductions and logs.

---

## 4. Frontend State Lifecycle & Security
*   **Authentication State**: Handled using `React Context`.
*   **JWT Token Pair handling**:
    *   **Access Token**: Stored in-memory in React state for security. Lifetime is 15 minutes.
    *   **Refresh Token**: Saved inside a secure HTTP-Only, SameSite=Strict cookie.
    *   **Silent Renewal**: Axios request interceptors intercept `401 Unauthorized` responses and silently call `/auth/refresh` to secure a new Access Token.
*   **CSS Style Tokens**: Custom CSS variables are defined in `/frontend/src/index.css` to govern background curves, glassmorphism card opacities, and animation speeds.
*   **Animations**: Built using `framer-motion` for spring-loaded sidebars, fading route changes, and entering cards.
