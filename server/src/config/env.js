
import dotenv from 'dotenv';

dotenv.config();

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

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  supabaseUrl: process.env.SUPABASE_URL || 'https://btamtmnjtepbfnvbitvf.supabase.co',
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY || 'sb_secret_Vut8qKGslHxwJlxGzWjWfQ_jebJCtyT',
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_ZLkhSNyYDbE3NwoubGF5dw_b5m5YBdu',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  isRazorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),

  isSupabaseConfigured: missingEnv.length === 0,
  missingEnv,
};
