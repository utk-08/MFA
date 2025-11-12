-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table (extends auth.users)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    encryption_key_salt TEXT NOT NULL,
    mfa_enabled BOOLEAN DEFAULT FALSE,
    mfa_method TEXT CHECK (mfa_method = 'email' OR mfa_method IS NULL),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create passwords table
CREATE TABLE IF NOT EXISTS public.passwords (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    website_url TEXT,
    notes TEXT,
    category TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create index on user_id for passwords
CREATE INDEX IF NOT EXISTS idx_passwords_user_id ON public.passwords(user_id);

-- Create mfa_sessions table
CREATE TABLE IF NOT EXISTS public.mfa_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    method TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create index on token for mfa_sessions
CREATE INDEX IF NOT EXISTS idx_mfa_sessions_token ON public.mfa_sessions(token);
CREATE INDEX IF NOT EXISTS idx_mfa_sessions_user_id ON public.mfa_sessions(user_id);

-- Enable Row Level Security
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passwords ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mfa_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for users table
CREATE POLICY "Users can view their own data"
    ON public.users FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update their own data"
    ON public.users FOR UPDATE
    USING (auth.uid() = id);

-- RLS Policies for passwords table
CREATE POLICY "Users can view their own passwords"
    ON public.passwords FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own passwords"
    ON public.passwords FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own passwords"
    ON public.passwords FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own passwords"
    ON public.passwords FOR DELETE
    USING (auth.uid() = user_id);

-- RLS Policies for mfa_sessions table
CREATE POLICY "Users can view their own MFA sessions"
    ON public.mfa_sessions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own MFA sessions"
    ON public.mfa_sessions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own MFA sessions"
    ON public.mfa_sessions FOR UPDATE
    USING (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = TIMEZONE('utc'::text, NOW());
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger for users table
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger for passwords table
CREATE TRIGGER update_passwords_updated_at BEFORE UPDATE ON public.passwords
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create password_access_codes table for MFA password access
CREATE TABLE IF NOT EXISTS public.password_access_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create indexes for password_access_codes
CREATE INDEX IF NOT EXISTS idx_password_access_codes_user_id ON public.password_access_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_password_access_codes_code_hash ON public.password_access_codes(code_hash);

-- Enable Row Level Security for password_access_codes
ALTER TABLE public.password_access_codes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for password_access_codes table
CREATE POLICY "Users can view their own password access codes"
    ON public.password_access_codes FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own password access codes"
    ON public.password_access_codes FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own password access codes"
    ON public.password_access_codes FOR UPDATE
    USING (auth.uid() = user_id);

-- Create temporary_access_tokens table for MFA token-based access
CREATE TABLE IF NOT EXISTS public.temporary_access_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Create indexes for temporary_access_tokens
CREATE INDEX IF NOT EXISTS idx_temporary_access_tokens_user_id ON public.temporary_access_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_temporary_access_tokens_token ON public.temporary_access_tokens(token);

-- Enable Row Level Security for temporary_access_tokens
ALTER TABLE public.temporary_access_tokens ENABLE ROW LEVEL SECURITY;

-- RLS Policies for temporary_access_tokens table
CREATE POLICY "Users can view their own temporary access tokens"
    ON public.temporary_access_tokens FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own temporary access tokens"
    ON public.temporary_access_tokens FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own temporary access tokens"
    ON public.temporary_access_tokens FOR UPDATE
    USING (auth.uid() = user_id);
