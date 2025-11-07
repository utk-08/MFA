# Email MFA Setup - Quick Guide

## ✅ SMS Removed Successfully

All SMS functionality has been removed. The app now supports:
- **TOTP** (Authenticator Apps)
- **Email** (via Supabase SMTP)
- **TOTP + Email** (combined)

## 📧 Email Setup for Production

### Step 1: Choose Email Provider (Recommended: Resend)

1. Sign up at [resend.com](https://resend.com) (free tier available)
2. Create an API key
3. Verify your domain (or use test domain for development)

### Step 2: Configure SMTP in Supabase

1. Go to your Supabase Dashboard
2. Navigate to **Settings** → **Auth** → **SMTP Settings**
3. Enable **Custom SMTP**
4. Enter credentials:

```
SMTP Host: smtp.resend.com
SMTP Port: 587
SMTP User: resend
SMTP Password: [your_resend_api_key]
Sender Email: noreply@yourdomain.com (or use Resend's test domain)
Sender Name: Password Manager
```

5. Click **Save**

### Step 3: Test Email Sending

1. Go to **Authentication** → **Users**
2. Try sending a password reset email to test SMTP
3. Check if email arrives in inbox

## 🧪 Development Mode

In development, MFA codes are:
- ✅ Logged to server console
- ✅ Returned in API response (for testing)
- ✅ Shown in browser alert (if enabled)

**To see codes:**
1. Check your terminal/console where `npm run dev` is running
2. Look for: `[DEV] MFA Code for user@example.com: 123456`

## 📝 Database Migration

If you have an existing database, run:

```sql
-- Remove phone_number column
ALTER TABLE public.users DROP COLUMN IF EXISTS phone_number;

-- Update constraint
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_mfa_method_check;
ALTER TABLE public.users ADD CONSTRAINT users_mfa_method_check 
  CHECK (mfa_method IN ('totp', 'email', 'totp+email'));

-- Update existing users with SMS methods
UPDATE public.users 
SET mfa_method = 'email' 
WHERE mfa_method IN ('sms', 'totp+sms');
```

Or use the migration script: `supabase/migration_remove_sms.sql`

## 🎯 Quick Start

1. **Update database schema** (run `supabase/schema.sql` if fresh install)
2. **Configure SMTP** in Supabase Dashboard
3. **Test email sending** 
4. **Enable Email MFA** in app settings
5. **Test login flow** with email MFA

## 📚 Full Documentation

- **Detailed Setup**: See [SUPABASE_EMAIL_SETUP.md](./SUPABASE_EMAIL_SETUP.md)
- **Changelog**: See [CHANGELOG_SMS_REMOVAL.md](./CHANGELOG_SMS_REMOVAL.md)
- **Troubleshooting**: See [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)

## ✨ What's Working Now

- ✅ TOTP MFA (Authenticator Apps)
- ✅ Email MFA (via Supabase SMTP)
- ✅ TOTP + Email combined MFA
- ✅ Development mode with console logging
- ✅ Production-ready email configuration

## 🚫 What's Removed

- ❌ SMS MFA
- ❌ Phone number storage
- ❌ SMS provider configuration
- ❌ All SMS-related UI components

