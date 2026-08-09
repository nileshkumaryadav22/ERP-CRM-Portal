# Production Deployment Guide

This guide outlines deployment configurations, environment variables, and Docker container startup guidelines.

---

## 1. Docker Compose Multi-Container Orchestration
We run three container services in production:
1.  **db**: PostgreSQL database server (postgres:15-alpine).
2.  **backend**: Express API server built via multi-stage compiling (node:20-alpine).
3.  **frontend**: React static assets served via Nginx (nginx:stable-alpine).

---

## 2. Docker Startup Script
To build and start all containers:
```bash
docker compose up --build -d
```

### Automatic Initializations
When the backend container boots up:
1.  It automatically applies all pending migrations using:
    ```bash
    npx prisma migrate deploy
    ```
2.  It populates required initial roles, admin users, and categories using:
    ```bash
    npx prisma db seed
    ```

---

## 3. Environment Variables
Configure these variables inside a production `.env` file:

### Backend
*   `PORT`: Port for the API server (default `5000`).
*   `DATABASE_URL`: Connection string (`postgresql://postgres:password123@db:5432/erp_crm?schema=public`).
*   `JWT_SECRET`: Random key used to sign Access/Refresh tokens.
*   `NODE_ENV`: Set to `production` to hide server stack traces.
*   `FRONTEND_URL`: URL of the frontend client to configure CORS.

### Frontend
*   `VITE_API_URL`: Root endpoint URL of the backend API.

---

## 4. Production Reverse Proxy (Nginx)
In production, Nginx should terminated SSL and route requests:

```nginx
server {
    listen 80;
    server_name erp-portal.company.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name erp-portal.company.com;

    ssl_certificate /etc/letsencrypt/live/erp-portal.company.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/erp-portal.company.com/privkey.pem;

    # React Frontend Router
    location / {
        proxy_pass http://localhost:8080; # Frontend container mapped port
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Express REST API
    location /api/v1 {
        proxy_pass http://localhost:5000; # Backend container mapped port
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
