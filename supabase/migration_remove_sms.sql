-- Migration to remove SMS support and phone_number column
-- Run this if you have an existing database with SMS support

-- Remove phone_number column from users table
ALTER TABLE public.users DROP COLUMN IF EXISTS phone_number;

-- Update mfa_method constraint to remove SMS options
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_mfa_method_check;
ALTER TABLE public.users ADD CONSTRAINT users_mfa_method_check 
  CHECK (mfa_method IN ('totp', 'email', 'totp+email'));

-- Update any existing users with SMS methods to email
UPDATE public.users 
SET mfa_method = 'email' 
WHERE mfa_method IN ('sms', 'totp+sms');

-- Clean up any MFA sessions with SMS methods
DELETE FROM public.mfa_sessions 
WHERE method IN ('sms', 'totp+sms');

