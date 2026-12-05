# FRESHORA — Manual Supabase Setup & Verification Guide

**Important:** This guide is for the project owner to execute manually in the Supabase Dashboard. No SQL has been executed automatically, and no database tables, policies, or buckets exist in Supabase until you run [`database_setup.sql`](file:///h:/FRESHORA/database_setup.sql) and verify the results.

---

## 1. Prerequisites & Backup
1. Open the [Supabase Dashboard](https://supabase.com/dashboard) and select your **FRESHORA** project.
2. Check **Table Editor** (`public` schema):
   - **If the project is empty:** You may proceed directly.
   - **If the project already contains tables:** **Take a database backup first** (Dashboard → Database → Backups) and inspect for table/enum name conflicts before running the script.

## 2. Execute `database_setup.sql`
1. In the Supabase Dashboard, open **SQL Editor** → **New query**.
2. Open [`database_setup.sql`](file:///h:/FRESHORA/database_setup.sql) from this repository, copy its full contents, and paste into the SQL Editor.
3. Click **Run**.
4. Confirm the transaction completes without errors.

## 3. Run Post-Install Verification
Section 29 of [`database_setup.sql`](file:///h:/FRESHORA/database_setup.sql) includes four verification queries. Confirm:
- **Tables:** All expected `public` tables appear (30 tables total: `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, `brand_profile`, `categories`, `suppliers`, `products`, `product_categories`, `product_variants`, `product_media`, `ingredients`, `product_ingredients`, `price_promotions`, `stock_movements`, `tax_configurations`, `coupons`, `customers`, `customer_addresses`, `orders`, `order_items`, `order_status_history`, `payment_records`, `homepage_banners`, `shipping_settings`, `serviceable_zones`, `business_settings`, `admin_notifications`, `audit_logs`).
- **RLS:** `rowsecurity = true` for every table in `public`.
- **Seed Data:** 6 roles (`super_admin`, `admin`, and 4 future staff roles) and 8 categories (`Fruit Juices` through `Juice Combo Packs`).
- **Storage Bucket:** `product-media` exists with `public = true`, `file_size_limit = 5242880` (5 MB), and `allowed_mime_types = {image/jpeg, image/png, image/webp}`.

## 4. Manual Storage Dashboard Check (If Needed)
If your Supabase project restricts `INSERT INTO storage.buckets` from SQL Editor:
1. Go to **Storage** → **New bucket**.
2. Name: `product-media`
3. Toggle **Public bucket**: **ON** (published product images are readable publicly; write/delete remain admin-only via `storage.objects` policies).
4. Set **File size limit** to `5 MB` and **Allowed MIME types** to `image/jpeg, image/png, image/webp`.
5. Verify in **Storage → Policies** that `product_media_public_read`, `product_media_admin_insert`, `product_media_admin_update`, and `product_media_admin_delete` are active on `storage.objects`.

## 5. Bootstrap the First Super Admin Account
Do **not** create a public registration endpoint for admins. Follow this controlled manual procedure:
1. In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user**.
2. Enter the owner's admin email and a strong password, and mark **Auto Confirm User** (or verify via email).
3. Copy the newly created user's **UUID** from the `Users` table.
4. In **SQL Editor**, run the following snippet (replacing `<OWNER_AUTH_UUID>` and `<OWNER_EMAIL>` with the actual values):

```sql
-- 1. Create the application profile linked to auth.users
INSERT INTO public.profiles (id, email, full_name, is_active)
VALUES ('<OWNER_AUTH_UUID>', '<OWNER_EMAIL>', 'FRESHORA Owner', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 2. Assign the super_admin role
INSERT INTO public.user_roles (user_id, role_id, is_active)
SELECT '<OWNER_AUTH_UUID>', r.id, TRUE
FROM public.roles r
WHERE r.code = 'super_admin'
ON CONFLICT (user_id, role_id) DO UPDATE SET is_active = TRUE;
```

5. Verify the assignment:
```sql
SELECT p.email, r.code AS role_code, ur.is_active
FROM public.user_roles ur
JOIN public.profiles p ON p.id = ur.user_id
JOIN public.roles r ON r.id = ur.role_id
WHERE p.id = '<OWNER_AUTH_UUID>';
```

## 6. Obtain & Paste Local Environment Variables
Both `client/.env` and `server/.env` have already been created with placeholder values and are ignored by Git (`.gitignore`).

In your Supabase Dashboard, open **Project Settings**:
1. **Supabase Project URL:** Open **Project Settings → Data API** (or **API**) and copy **Project URL** (`https://<project-ref>.supabase.co`).
   - Paste into **`client/.env`** as `VITE_SUPABASE_URL=...`
   - Paste into **`server/.env`** as `SUPABASE_URL=...`
2. **Supabase Publishable Key:** Open **Project Settings → API Keys** and copy the **Publishable key** (`sb_publishable_...`).
   - Paste into **`client/.env`** as `VITE_SUPABASE_PUBLISHABLE_KEY=...`
3. **Supabase Secret Key (Backend Only):** Open **Project Settings → API Keys** and reveal/copy your **Secret key** (`sb_secret_...`).
   - Paste into **`server/.env`** as `SUPABASE_SECRET_KEY=...`
   - **Never** paste `SUPABASE_SECRET_KEY` into `client/.env`.

### Starting Backend & Frontend Separately
- **Backend terminal:** `cd server` → `npm run dev` (runs on `http://localhost:5000`)
- **Frontend terminal:** `cd client` → `npm run dev` (runs on `http://localhost:5173`)

## 7. Troubleshooting Common SQL Errors
- **`permission denied for schema storage` or `storage.buckets` insert fails:** Run Sections 1–26 and 28 without the `INSERT INTO storage.buckets` line, create `product-media` manually in the Storage Dashboard (§4 above), then run the `storage.objects` policies from Section 27.
- **`type "..." already exists`:** Safe—Section 2 wraps `CREATE TYPE` in `DO $$ ... EXCEPTION WHEN duplicate_object THEN NULL; END $$;`.
- **`foreign key constraint` error during Super Admin bootstrap:** Ensure `<OWNER_AUTH_UUID>` exists in `auth.users` first and that `public.profiles` is inserted before `public.user_roles`.
- **`42501: permission denied for table ...` when API queries Supabase:** Run the following least-privilege `GRANT` statements in Supabase SQL Editor (already included in the latest `database_setup.sql`):
```sql
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles, public.roles TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID), public.is_super_admin(UUID) TO authenticated;
```
