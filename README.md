# Mini ERP + CRM Operations Portal

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Visit%20App-brightgreen?style=for-the-badge&logo=vercel)](https://erp-crm-portal-nilesh3.vercel.app)
[![Backend API](https://img.shields.io/badge/Backend%20API-Render-blue?style=for-the-badge&logo=render)](https://erp-crm-backend-zcfg.onrender.com)
[![GitHub](https://img.shields.io/badge/Source%20Code-GitHub-black?style=for-the-badge&logo=github)](https://github.com/nileshkumaryadav22/ERP-CRM-Portal)

An enterprise-grade, high-fidelity operations portal designed to streamline **Customer Relationship Management (CRM)** follow-up timelines and **Enterprise Resource Planning (ERP)** multi-warehouse inventory/delivery workflows.

Built as a full-stack monorepo featuring a decoupled Node.js/Express API backend, a React/Vite web application frontend, and a multi-container Docker configuration.

---

## 🌐 Live Deployment

| Service | URL |
|---|---|
| 🖥️ **Frontend (React App)** | [https://erp-crm-portal-nilesh3.vercel.app](https://erp-crm-portal-nilesh3.vercel.app) |
| ⚙️ **Backend API (Express)** | [https://erp-crm-backend-zcfg.onrender.com](https://erp-crm-backend-zcfg.onrender.com) |
| 🗄️ **Database** | PostgreSQL on Supabase (ap-south-1 Mumbai) |

### Demo Login Credentials
| Role | Email | Password |
|---|---|---|
| 🔑 System Admin | `admin@erp.com` | `password123` |
| 📦 Warehouse Manager | `warehouse@erp.com` | `password123` |
| 💼 Sales Representative | `sales@erp.com` | `password123` |

> ⚠️ **Note**: The backend runs on Render's free tier and may take **30–50 seconds** to wake up on first request after inactivity.

---


## Technical Stack & Infrastructure
*   **Backend Server**: Node.js, Express, TypeScript, Prisma ORM, Zod, and JWT.
*   **Database**: PostgreSQL (Prisma Client configured with native transactional migrations).
*   **Frontend Client**: React, Vite, TypeScript, Vanilla CSS Modules, and Framer Motion.
*   **Container Orchestration**: Docker, Docker Compose.

---

## Architectural & Project Guides
To help developers and reviewers understand and deploy the portal, we provide the following dedicated architectural guides:
1.  **[ARCHITECTURE.md](./ARCHITECTURE.md)**: Details structural layouts, modular layers, data integrity transactions, and locking mechanisms.
2.  **[API_DOCUMENTATION.md](./API_DOCUMENTATION.md)**: Full REST API endpoint specification, parameter payloads, role restrictions, and JSON error shapes.
3.  **[SECURITY.md](./SECURITY.md)**: Reviews threat models, JWT token pairs, rate limit window buffers, and SQL injection protections.
4.  **[DEPLOYMENT.md](./DEPLOYMENT.md)**: Outlines production infrastructure guides, Nginx reverse proxy routing, and Docker execution commands.

---

## Setup & Local Run Guide

### Prerequisite Checklist
Make sure you have [Node.js v20+](https://nodejs.org) and [NPM v10+](https://npmjs.com) installed.

### 1. Launching the Backend Server
1.  Go to the `/backend` directory:
    ```bash
    cd backend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Boot the backend in development watch mode:
    ```bash
    npm run dev
    ```
    *The API will listen on port `5000`.*

### 2. Launching the React Client Web Application
1.  Go to the `/frontend` directory:
    ```bash
    cd frontend
    ```
2.  Install client dependencies:
    ```bash
    npm install
    ```
3.  Start the Vite local development compilation:
    ```bash
    npm run dev
    ```
    *The web UI will be accessible on port `5173`.*

### 3. Quick Login Credentials (Autofill support available on login screen)
*   **System Administrator**: `admin@erp.com` / `password123`
*   **Warehouse Manager**: `manager@erp.com` / `password123`
*   **Sales Representative**: `sales@erp.com` / `password123`
*   **Accounts Auditor**: `accounts@erp.com` / `password123`

---

## Running the Automated Test Suite

We provide a developer tool script to test the backend controllers, transaction limits, and role boundaries locally without requiring a manual PostgreSQL daemon config.

1.  Navigate to the `/backend` folder.
2.  Execute the automated test script:
    ```bash
    npx tsx src/tests/run-local-tests.ts
    ```
    *This script builds a local SQLite state, seeds database entities, checks stock verification boundaries, confirms database rollback on transaction failure, verifies HTTP 409 status code returns, and cleans up by restoring your PostgreSQL configuration files.*
