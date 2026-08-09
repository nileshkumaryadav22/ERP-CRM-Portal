import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { rateLimit } from 'express-rate-limit';

// Configure dotenv
dotenv.config();

// Imports
import { errorHandler } from './middlewares/errors.js';
import { authenticateJWT, requireRoles } from './middlewares/auth.js';
import { validateBody } from './middlewares/validation.js';

// Auth Controllers
import {
  login,
  refresh,
  logout,
  getMe,
  loginSchema
} from './controllers/auth.controller.js';

// CRM Controllers
import {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  createFollowUp,
  getCRMAnalytics,
  customerSchema,
  followUpSchema
} from './controllers/crm.controller.js';

// ERP Controllers
import {
  getCategories,
  createCategory,
  getProducts,
  createProduct,
  getWarehouses,
  getWarehouseStock,
  adjustStock,
  getChallans,
  getChallanById,
  createChallan,
  updateChallan,
  confirmChallan,
  getChallanPDF,
  cancelChallan,
  getERPAnalytics,
  createCategorySchema,
  createProductSchema,
  adjustStockSchema,
  createChallanSchema,
  updateChallanSchema
} from './controllers/erp.controller.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
const allowedOrigins = process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : ['http://localhost:5173', 'http://localhost:3000', 'http://localhost', 'http://localhost:80'];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    } else {
      return callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5000, // Safe high limit of 5000 requests globally to prevent blocking during active testing/interviews
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many requests from this IP, please try again after 15 minutes'
    }
  }
});
app.use('/api/', limiter);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logger
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ----------------------------------------
// ROUTE REGISTRATION
// ----------------------------------------

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, status: 'OK', timestamp: new Date() });
});

// Auth Routes
const authRouter = express.Router();
authRouter.post('/login', validateBody(loginSchema), login);
authRouter.post('/refresh', refresh);
authRouter.post('/logout', logout);
authRouter.get('/me', authenticateJWT, getMe);
app.use('/api/v1/auth', authRouter);

// CRM Routes
const crmRouter = express.Router();
crmRouter.use(authenticateJWT);
crmRouter.get('/customers', getCustomers);
crmRouter.get('/customers/:id', getCustomerById);
crmRouter.post('/customers', requireRoles('Admin', 'Sales Representative'), validateBody(customerSchema), createCustomer);
crmRouter.put('/customers/:id', requireRoles('Admin', 'Sales Representative'), validateBody(customerSchema), updateCustomer);
crmRouter.post('/customers/:id/follow-ups', requireRoles('Admin', 'Sales Representative'), validateBody(followUpSchema), createFollowUp);
crmRouter.get('/analytics', getCRMAnalytics);
app.use('/api/v1/crm', crmRouter);

// ERP Routes
const erpRouter = express.Router();
erpRouter.use(authenticateJWT);
// Categories
erpRouter.get('/categories', getCategories);
erpRouter.post('/categories', requireRoles('Admin', 'Warehouse Manager'), validateBody(createCategorySchema), createCategory);
// Products
erpRouter.get('/products', getProducts);
erpRouter.post('/products', requireRoles('Admin', 'Warehouse Manager'), validateBody(createProductSchema), createProduct);
// Warehouses
erpRouter.get('/warehouses', getWarehouses);
erpRouter.get('/warehouses/:id/stock', getWarehouseStock);
// Stock Adjustment
erpRouter.post('/stock/adjust', requireRoles('Admin', 'Warehouse Manager'), validateBody(adjustStockSchema), adjustStock);
// Challans
erpRouter.get('/challans', getChallans);
erpRouter.get('/challans/:id', getChallanById);
erpRouter.post('/challans', requireRoles('Admin', 'Sales Representative'), validateBody(createChallanSchema), createChallan);
erpRouter.put('/challans/:id', requireRoles('Admin', 'Sales Representative'), validateBody(updateChallanSchema), updateChallan);
erpRouter.post('/challans/:id/confirm', requireRoles('Admin', 'Warehouse Manager'), confirmChallan);
erpRouter.post('/challans/:id/cancel', requireRoles('Admin', 'Warehouse Manager', 'Sales Representative'), cancelChallan);
erpRouter.get('/challans/:id/pdf', getChallanPDF);
// Analytics
erpRouter.get('/analytics', getERPAnalytics);
app.use('/api/v1/erp', erpRouter);

// Global Error Handler
app.use(errorHandler);

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
