# Troubleshooting Guide

## Common Issues and Solutions

### 1. "Your project's URL and Key are required" Error

**Error Message:**
```
Error: Your project's URL and Key are required to create a Supabase client!
```

**Solution:**
1. Make sure you have created a `.env.local` file in the root directory
2. Add the following environment variables:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
   ```
3. Get these values from your Supabase project:
   - Go to https://supabase.com/dashboard
   - Select your project
   - Go to Settings → API
   - Copy the URL and keys
4. **Restart your development server** after adding the environment variables
   ```bash
   # Stop the server (Ctrl+C) and restart
   npm run dev
   ```

### 2. Environment Variables Not Loading

**Symptoms:**
- Error persists after adding `.env.local`
- Server doesn't recognize the variables

**Solution:**
1. Make sure `.env.local` is in the root directory (same level as `package.json`)
2. Check for typos in variable names (case-sensitive)
3. Make sure there are no spaces around the `=` sign
4. Restart the development server
5. Clear Next.js cache:
   ```bash
   rm -rf .next
   npm run dev
   ```

### 3. Database Schema Errors

**Error Message:**
```
relation "public.users" does not exist
```

**Solution:**
1. Go to your Supabase project SQL Editor
2. Copy the entire contents of `supabase/schema.sql`
3. Paste and run it in the SQL Editor
4. Verify the tables were created:
   - `users`
   - `passwords`
   - `mfa_sessions`

### 4. Authentication Errors

**Error Message:**
```
Invalid credentials
```

**Solution:**
1. Make sure you've run the database schema SQL
2. Try creating a new account
3. Check Supabase Auth settings:
   - Go to Authentication → Providers
   - Make sure Email provider is enabled
   - Check email confirmation settings

### 5. MFA Not Working

**Symptoms:**
- TOTP codes not verifying
- Email codes not received

**Solution:**
1. **TOTP:**
   - Make sure you're using the correct authenticator app
   - Check that your device time is synchronized
   - Try regenerating the QR code

2. **Email:**
   - Check Supabase SMTP settings (Settings → Auth → SMTP Settings)
   - Verify email provider is configured (Resend, SendGrid, etc.)
   - Check spam folder
   - In development, check server logs for MFA codes
   - See [SUPABASE_EMAIL_SETUP.md](./SUPABASE_EMAIL_SETUP.md) for setup instructions

### 6. Encryption/Decryption Errors

**Error Message:**
```
Decryption error
```

**Solution:**
1. Make sure you're using the correct master password
2. The master password cannot be recovered if forgotten
3. Check browser console for detailed error messages
4. Try logging out and logging back in

### 7. Build Errors

**Error Message:**
```
Module not found
```

**Solution:**
1. Delete `node_modules` and reinstall:
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```
2. Clear Next.js cache:
   ```bash
   rm -rf .next
   npm run dev
   ```

### 8. Port Already in Use

**Error Message:**
```
Port 3000 is already in use
```

**Solution:**
1. Find and kill the process using port 3000:
   ```bash
   # macOS/Linux
   lsof -ti:3000 | xargs kill -9
   
   # Windows
   netstat -ano | findstr :3000
   taskkill /PID <PID> /F
   ```
2. Or use a different port:
   ```bash
   PORT=3001 npm run dev
   ```

## Getting Help

1. Check the `/env-check` page for environment variable setup
2. Review the [README.md](./README.md) for setup instructions
3. Check [ENCRYPTION.md](./ENCRYPTION.md) for encryption details
4. Verify your Supabase project is properly configured
5. Check browser console and server logs for detailed error messages

## Environment Variable Checklist

- [ ] `.env.local` file exists in root directory
- [ ] `NEXT_PUBLIC_SUPABASE_URL` is set
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` is set
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is set
- [ ] No spaces around `=` signs
- [ ] Variable names are correct (case-sensitive)
- [ ] Development server was restarted after adding variables
- [ ] Database schema has been run in Supabase

## Verification Steps

1. **Check Environment Variables:**
   ```bash
   # Should show your Supabase URL (be careful not to expose keys)
   echo $NEXT_PUBLIC_SUPABASE_URL
   ```

2. **Verify Database:**
   - Go to Supabase Dashboard → Table Editor
   - You should see: `users`, `passwords`, `mfa_sessions`

3. **Test Connection:**
   - Try accessing `/env-check` page
   - It should show setup status

4. **Test Authentication:**
   - Try creating a new account
   - Check Supabase Auth → Users for the new user

