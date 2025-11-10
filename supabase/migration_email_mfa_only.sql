-- Migration: Remove Master Password and TOTP, Implement Email-Only MFA
-- This migration removes master password support and TOTP, keeping only email MFA
-- Run this script in your Supabase SQL Editor

BEGIN;

-- Step 1: Remove master_password_hash column from users table
-- Note: This will permanently delete master password hashes
-- Existing encrypted passwords cannot be decrypted after this migration
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'users' 
        AND column_name = 'master_password_hash'
    ) THEN
        ALTER TABLE public.users DROP COLUMN master_password_hash;
        RAISE NOTICE 'Removed master_password_hash column';
    ELSE
        RAISE NOTICE 'master_password_hash column does not exist, skipping';
    END IF;
END $$;

-- Step 2: Remove totp_secret column from users table
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'users' 
        AND column_name = 'totp_secret'
    ) THEN
        ALTER TABLE public.users DROP COLUMN totp_secret;
        RAISE NOTICE 'Removed totp_secret column';
    ELSE
        RAISE NOTICE 'totp_secret column does not exist, skipping';
    END IF;
END $$;

-- Step 3: Update mfa_method constraint to only allow 'email' or NULL
DO $$
BEGIN
    -- Drop existing constraint if it exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND table_name = 'users' 
        AND constraint_name = 'users_mfa_method_check'
    ) THEN
        ALTER TABLE public.users DROP CONSTRAINT users_mfa_method_check;
        RAISE NOTICE 'Dropped existing mfa_method constraint';
    END IF;

    -- Update any existing users with TOTP or combined methods to email
    UPDATE public.users 
    SET mfa_method = 'email' 
    WHERE mfa_method IN ('totp', 'totp+email', 'sms', 'totp+sms')
       OR (mfa_method IS NOT NULL AND mfa_method != 'email');
    
    RAISE NOTICE 'Updated existing MFA methods to email';

    -- Add new constraint allowing only 'email' or NULL
    ALTER TABLE public.users 
    ADD CONSTRAINT users_mfa_method_check 
    CHECK (mfa_method = 'email' OR mfa_method IS NULL);
    
    RAISE NOTICE 'Added new mfa_method constraint (email only)';
END $$;

-- Step 4: Clean up MFA sessions with non-email methods
DELETE FROM public.mfa_sessions 
WHERE method NOT IN ('email', '')
   OR method IS NULL;

-- Step 5: Create password_access_codes table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.password_access_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Step 6: Create indexes for password_access_codes if they don't exist
CREATE INDEX IF NOT EXISTS idx_password_access_codes_user_id 
    ON public.password_access_codes(user_id);

CREATE INDEX IF NOT EXISTS idx_password_access_codes_code_hash 
    ON public.password_access_codes(code_hash);

-- Step 7: Enable Row Level Security for password_access_codes
ALTER TABLE public.password_access_codes ENABLE ROW LEVEL SECURITY;

-- Step 8: Drop existing RLS policies for password_access_codes if they exist
DO $$
BEGIN
    DROP POLICY IF EXISTS "Users can view their own password access codes" 
        ON public.password_access_codes;
    DROP POLICY IF EXISTS "Users can insert their own password access codes" 
        ON public.password_access_codes;
    DROP POLICY IF EXISTS "Users can update their own password access codes" 
        ON public.password_access_codes;
END $$;

-- Step 9: Create RLS policies for password_access_codes
CREATE POLICY "Users can view their own password access codes"
    ON public.password_access_codes FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own password access codes"
    ON public.password_access_codes FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own password access codes"
    ON public.password_access_codes FOR UPDATE
    USING (auth.uid() = user_id);

-- Step 10: Ensure encryption_key_salt column exists (should already exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'users' 
        AND column_name = 'encryption_key_salt'
    ) THEN
        ALTER TABLE public.users 
        ADD COLUMN encryption_key_salt TEXT NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex');
        RAISE NOTICE 'Added encryption_key_salt column';
    ELSE
        RAISE NOTICE 'encryption_key_salt column already exists';
    END IF;
END $$;

-- Step 11: Update any users without encryption_key_salt
UPDATE public.users 
SET encryption_key_salt = encode(gen_random_bytes(16), 'hex')
WHERE encryption_key_salt IS NULL OR encryption_key_salt = '';

-- Step 12: Clean up old password access codes (older than 1 hour)
DELETE FROM public.password_access_codes 
WHERE expires_at < NOW() - INTERVAL '1 hour';

COMMIT;

-- Migration complete!
-- 
-- IMPORTANT NOTES:
-- 1. All master passwords have been removed. Users will need to re-register or 
--    their existing encrypted passwords cannot be decrypted.
-- 2. All TOTP secrets have been removed. Users with TOTP MFA have been migrated to email MFA.
-- 3. The password_access_codes table has been created for MFA-protected password access.
-- 4. Existing encrypted passwords in the database cannot be decrypted without the master password.
--    Consider exporting/backing up data before running this migration if needed.

