import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import categoriesRoutes from './routes/categories.js';
import suppliersRoutes from './routes/suppliers.js';
import ingredientsRoutes from './routes/ingredients.js';
import productsRoutes from './routes/products.js';
import inventoryRoutes from './routes/inventory.js';
import promotionsRoutes from './routes/promotions.js';
import taxesRoutes from './routes/taxes.js';
import couponsRoutes from './routes/coupons.js';
import ordersRoutes from './routes/orders.js';
import shipmentsRoutes from './routes/shipments.js';
import paymentsRoutes from './routes/payments.js';
import customersRoutes from './routes/customers.js';
import contentRoutes from './routes/content.js';
import settingsRoutes from './routes/settings.js';
import activityRoutes from './routes/activity.js';
import storeRoutes from './routes/store.js';
import customerRoutes from './routes/customer.js';
import checkoutRoutes, { razorpayWebhookHandler } from './routes/checkout.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
const allowedOrigins = env.corsOrigin
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (process.env.VERCEL_URL) {
  allowedOrigins.push(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  allowedOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}

const isDevLocalViteOrigin = (origin) =>
  !process.env.VERCEL &&
  env.nodeEnv !== 'production' &&
  /^http:\/\/(localhost|127\.0\.0\.1):517[0-9]$/.test(origin);

const corsOptions = {
  origin(origin, callback) {
    if (
      !origin ||
      allowedOrigins.includes(origin) ||
      isDevLocalViteOrigin(origin) ||
      (process.env.VERCEL && origin.endsWith('.vercel.app'))
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Idempotency-Key'],
  credentials: true,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);
// Razorpay webhook requires raw body for HMAC signature verification before express.json()
app.post('/api/checkout/webhook', express.raw({ type: 'application/json' }), razorpayWebhookHandler);

app.use(express.json({ limit: '2mb' }));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Welcome to FRESHORA API — Fresh Juice. Real Goodness.',
    status: 'ok',
    health: '/api/health',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/suppliers', suppliersRoutes);
app.use('/api/ingredients', ingredientsRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/promotions', promotionsRoutes);
app.use('/api/taxes', taxesRoutes);
app.use('/api/coupons', couponsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/shipments', shipmentsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/activity', activityRoutes);

// Phase 2 Customer Storefront, Account & Checkout APIs
app.use('/api/store', storeRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/checkout', checkoutRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

if (!process.env.VERCEL) {
  app.listen(env.port, () => {
    console.log(`FRESHORA Admin API listening on http://localhost:${env.port}`);
    if (!env.isSupabaseConfigured) {
      console.warn(`Warning: Supabase env vars missing (${env.missingEnv.join(', ')}). Check server/.env`);
    }
  });
}

export default app;
