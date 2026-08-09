# Security Policy & Implementation details

This document outlines the security controls, authentication patterns, and threat mitigations implemented in the portal.

---

## 1. Authentication Security

### Password Hashing
*   All user passwords are encrypted on register/seed utilizing `bcryptjs` with **10 salt rounds**. Clear-text passwords are never saved in the database.

### JWT Token Structure
We use a token pair design:
1.  **Access Token**: Short-lived (15 minutes). Contains user context claims (ID, email, name, role). Sent in the `Authorization: Bearer <token>` header. Stored in memory on the client side (not in local storage or session storage) to protect against Cross-Site Scripting (XSS) leaks.
2.  **Refresh Token**: Long-lived (7 days). Stored inside a secure **HTTP-only, SameSite=Strict** cookie. This shields the token from malicious browser scripts.

---

## 2. API Authorization & RBAC Middleware
*   **Endpoint Restrictions**: Specific mutating endpoints check user claims via the `requireRoles` Express middleware.
*   **Frontend trimming**: The web client hides action buttons and locks routing views based on the active session role context. However, the client is backed by strict server-side authorization guards to ensure that manually triggered API calls are blocked.

---

## 3. Threat Mitigations

### DDoS & Brute-Force Rate Limiting
*   Integrated `express-rate-limit` middleware on all API routes:
    ```typescript
    windowMs: 15 * 60 * 1000 // 15-minute window
    max: 100 // maximum requests per IP
    ```
*   Authentication endpoints are protected to block password guessing attempts.

### SQL Injection Protection
*   The database uses **Prisma ORM** which automatically parameterizes all standard queries.
*   For custom row locks where raw queries are needed, we execute parameterized raw statements (`tx.$queryRawUnsafe` or `tx.$queryRaw`) to make SQL injection impossible.

### CORS Origin Restriction
*   In production, CORS is restricted to trust only the host domain specified in `FRONTEND_URL`. In development settings, it falls back to trust localhost domains.

### Error Stack Masking
*   The global Express error boundary catches all exceptions. In production (`NODE_ENV=production`), database logs and code call stacks are replaced with a generic error code before sending the response to the user, preventing information leakage.
