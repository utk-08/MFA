# SMS Removal - Changelog

## Summary

SMS MFA support has been completely removed from the application. The application now supports only:
- **TOTP** (Authenticator Apps like Google Authenticator, Authy)
- **Email** (via Supabase SMTP)
- **TOTP + Email** (combined method)

## Changes Made

### 1. Database Schema (`supabase/schema.sql`)
- ✅ Removed `phone_number` column from `users` table
- ✅ Updated `mfa_method` constraint to only allow: `'totp'`, `'email'`, `'totp+email'`
- ✅ Removed SMS-related options: `'sms'`, `'totp+sms'`

### 2. API Routes

#### `app/api/auth/mfa/setup/route.ts`
- ✅ Removed `phoneNumber` parameter
- ✅ Removed SMS method validation
- ✅ Removed phone number encryption logic
- ✅ Updated method validation to only allow TOTP and Email methods

#### `app/api/auth/mfa/send-code/route.ts`
- ✅ Removed all SMS sending logic
- ✅ Updated to use Supabase email service
- ✅ Added development mode logging for MFA codes

#### `app/api/auth/mfa/verify/route.ts`
- ✅ Removed SMS verification logic
- ✅ Updated to handle TOTP, Email, and TOTP+Email methods
- ✅ Added support for combined TOTP+Email verification

### 3. UI Components

#### `components/settings/MFASetup.tsx`
- ✅ Removed SMS option from method selection
- ✅ Removed phone number input field
- ✅ Updated UI to show only 3 options: TOTP, Email, TOTP+Email
- ✅ Updated method labels and descriptions

#### `components/auth/MFAVerification.tsx`
- ✅ Removed SMS method handling
- ✅ Updated method labels
- ✅ Removed SMS from auto-send logic

### 4. Documentation

#### Updated Files:
- ✅ `README.md` - Removed SMS references, added email setup notes
- ✅ `supabase/README.md` - Removed SMS configuration, added email setup
- ✅ `TROUBLESHOOTING.md` - Removed SMS troubleshooting section
- ✅ `ENCRYPTION.md` - Removed phone number encryption reference

#### New Files:
- ✅ `SUPABASE_EMAIL_SETUP.md` - Comprehensive email setup guide
- ✅ `supabase/migration_remove_sms.sql` - Migration script for existing databases

### 5. Library Files

#### `lib/mfa.ts`
- ✅ Updated comments to remove SMS references
- ✅ Updated function descriptions

## Migration Instructions

If you have an existing database with SMS support:

1. **Run the migration script:**
   ```sql
   -- Run the SQL from supabase/migration_remove_sms.sql
   ```

2. **Or manually update:**
   ```sql
   -- Remove phone_number column
   ALTER TABLE public.users DROP COLUMN IF EXISTS phone_number;
   
   -- Update constraint
   ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_mfa_method_check;
   ALTER TABLE public.users ADD CONSTRAINT users_mfa_method_check 
     CHECK (mfa_method IN ('totp', 'email', 'totp+email'));
   
   -- Update existing users
   UPDATE public.users 
   SET mfa_method = 'email' 
   WHERE mfa_method IN ('sms', 'totp+sms');
   ```

## Email Setup

For Email MFA to work, you need to configure SMTP in Supabase:

1. **See `SUPABASE_EMAIL_SETUP.md`** for detailed instructions
2. **Quick setup:**
   - Go to Supabase Dashboard → Settings → Auth → SMTP Settings
   - Enable Custom SMTP
   - Configure your email provider (Resend, SendGrid, etc.)
   - Test email sending

## Development Mode

In development mode:
- MFA codes are logged to the console
- Check server logs for email codes
- Codes are also returned in API responses (development only)

## Testing

1. **Test TOTP:**
   - Enable TOTP MFA in settings
   - Scan QR code with authenticator app
   - Verify login with TOTP code

2. **Test Email:**
   - Enable Email MFA in settings
   - Check server logs for MFA code (development)
   - Or check email inbox (production with SMTP configured)

3. **Test Combined:**
   - Enable TOTP + Email MFA
   - Try logging in with either TOTP code or email code
   - Both should work

## Next Steps

1. ✅ Run the database migration if you have existing data
2. ✅ Configure SMTP in Supabase for production email sending
3. ✅ Test all MFA methods
4. ✅ Update any existing users with SMS methods

## Support

For email setup issues, see:
- `SUPABASE_EMAIL_SETUP.md` - Detailed email configuration guide
- `TROUBLESHOOTING.md` - Common issues and solutions

