# REST API Documentation

All API endpoints are prefixed with `/api/v1`. Headers must include `Authorization: Bearer <JWT_ACCESS_TOKEN>`.

---

## 1. Authentication Endpoints

### Login
*   **Route**: `POST /auth/login`
*   **Access**: Public
*   **Body Payload**:
    ```json
    {
      "email": "admin@erp.com",
      "password": "password123"
    }
    ```
*   **Response (200 OK)**:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "eyJhbG...",
        "refreshToken": "eyJhbG...",
        "user": {
          "id": "e93a0bde-...",
          "email": "admin@erp.com",
          "name": "Admin User",
          "role": "Admin"
        }
      }
    }
    ```

### Silent Refresh
*   **Route**: `POST /auth/refresh`
*   **Access**: Public (Cookie read fallback to body payload)
*   **Response (200 OK)**:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "eyJhbG..."
      }
    }
    ```

### Profile Fetch
*   **Route**: `GET /auth/me`
*   **Access**: Authenticated

---

## 2. Customer CRM Endpoints

### List Customers
*   **Route**: `GET /crm/customers`
*   **Access**: Authenticated (All Roles)

### Create Customer
*   **Route**: `POST /crm/customers`
*   **Access**: Restricted (`Admin`, `Sales Representative`)
*   **Body Payload**:
    ```json
    {
      "name": "Globex Industries",
      "email": "procure@globex.net",
      "phone": "+1-555-0301",
      "address": "99 Summit Ave, CO"
    }
    ```

### Log Customer Follow-up
*   **Route**: `POST /crm/customers/:id/follow-ups`
*   **Access**: Restricted (`Admin`, `Sales Representative`)
*   **Body Payload**:
    ```json
    {
      "contactType": "CALL",
      "details": "Spoke with client regarding product catalog pricing details.",
      "scheduledAt": "2026-08-15T12:00:00.000Z"
    }
    ```

---

## 3. Product Catalog & Stocks Endpoints

### List Product Catalog
*   **Route**: `GET /erp/products`
*   **Access**: Authenticated (All Roles)

### Create Product
*   **Route**: `POST /erp/products`
*   **Access**: Restricted (`Admin`, `Warehouse Manager`)
*   **Body Payload**:
    ```json
    {
      "categoryId": "c928bde0-...",
      "sku": "PROD-MONITOR-02",
      "name": "Curved Monitor 34-inch",
      "description": "Premium monitor for operations workstations",
      "unitPrice": 450.00,
      "minStockThreshold": 4
    }
    ```

### Adjust Inventory Stock
*   **Route**: `POST /erp/stock/adjust`
*   **Access**: Restricted (`Admin`, `Warehouse Manager`)
*   **Body Payload**:
    ```json
    {
      "productId": "p920bde0-...",
      "warehouseId": "w910bde0-...",
      "quantityDelta": 20,
      "movementType": "PURCHASE"
    }
    ```

---

## 4. Sales Challan Endpoints

### List Challans
*   **Route**: `GET /erp/challans`
*   **Access**: Authenticated

### Create Challan (Draft)
*   **Route**: `POST /erp/challans`
*   **Access**: Restricted (`Admin`, `Sales Representative`)
*   **Body Payload**:
    ```json
    {
      "customerId": "c928bde0-...",
      "warehouseId": "w910bde0-...",
      "items": [
        { "productId": "p920bde0-...", "quantity": 5 }
      ]
    }
    ```

### Confirm & Dispatch Challan
*   **Route**: `POST /erp/challans/:id/confirm`
*   **Access**: Restricted (`Admin`, `Warehouse Manager`)
*   **Response (200 OK)**: Marks challan as `CONFIRMED` and decrements stock.
*   **Response (409 Conflict)**: If stock is insufficient.
    ```json
    {
      "success": false,
      "error": {
        "code": "INSUFFICIENT_STOCK",
        "message": "Insufficient stock for Product SKU \"PROD-LAPTOP-01\" in Warehouse. Requested: 10, Available: 6."
      }
    }
    ```
