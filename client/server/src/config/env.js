
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Read consolidated environment variables from client/.env regardless of cwd
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const isPlaceholder = (val) =>
  !val ||
  val.includes('YOUR_PROJECT_ID') ||
  val.includes('PASTE_YOUR_');

const requiredEnv = [
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
];

const missingEnv = requiredEnv.filter((key) =>
  isPlaceholder(process.env[key])
);

const razorpayKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
const razorpayKeySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const razorpayWebhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  supabaseUrl: process.env.SUPABASE_URL || 'https://btamtmnjtepbfnvbitvf.supabase.co',
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_ZLkhSNyYDbE3NwoubGF5dw_b5m5YBdu',

  razorpayKeyId,
  razorpayKeySecret,
  razorpayWebhookSecret,
  isRazorpayConfigured:
    Boolean(razorpayKeyId) &&
    Boolean(razorpayKeySecret) &&
    !isPlaceholder(razorpayKeyId) &&
    !isPlaceholder(razorpayKeySecret),

  resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
  emailFrom: (process.env.EMAIL_FROM || '').trim(),

  isSupabaseConfigured: missingEnv.length === 0,
  missingEnv,
};
