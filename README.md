# Password Manager with Multi-Factor Authentication

A secure password manager built with Next.js, Supabase, and MFA support.

## Features

- 🔐 **Secure Password Storage**: Client-side encryption using AES-GCM
- 🔑 **Master Password**: Separate master password for encryption key derivation
- 🛡️ **Multi-Factor Authentication**: Support for TOTP and Email MFA
- 🔍 **Password Management**: Add, edit, delete, and search passwords
- 🎲 **Password Generator**: Generate strong, customizable passwords
- 🎨 **Modern UI**: Beautiful, responsive interface with Tailwind CSS
- 🔒 **Row Level Security**: Database-level security with Supabase RLS

## Tech Stack

- **Frontend/Backend**: Next.js 14 (App Router)
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth + Custom MFA
- **Encryption**: Web Crypto API (AES-GCM, PBKDF2)
- **UI**: Tailwind CSS + shadcn/ui components
- **MFA**: otplib for TOTP, Supabase Email for Email MFA

## Setup Instructions

### 1. Prerequisites

- Node.js 18+ installed
- A Supabase account (free tier works)

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to SQL Editor and run the SQL from `supabase/schema.sql`
3. Copy your Supabase URL and anon key from Settings > API
4. Copy your service role key from Settings > API (keep this secret!)

### 4. Configure Environment Variables

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

**Important**: After creating `.env.local`, restart your development server for the changes to take effect.

If you see errors about missing environment variables, visit `/env-check` for setup instructions.

### 5. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Sign Up

1. Navigate to `/signup`
2. Enter your email, password, and master password
3. The master password is used to encrypt your passwords (keep it safe!)

### Sign In

1. Navigate to `/login`
2. Enter your email, password, and master password
3. If MFA is enabled, you'll be prompted for a verification code

### Enable MFA

1. Go to Settings
2. Choose your MFA method:
   - **TOTP**: Scan QR code with an authenticator app (Google Authenticator, Authy, etc.)
   - **Email**: Receive codes via email (requires SMTP configuration in Supabase)
   - **Combined**: Use TOTP + Email (supports both methods)

**Note**: For email MFA to work in production, you need to configure SMTP in your Supabase Dashboard. See [SUPABASE_EMAIL_SETUP.md](./SUPABASE_EMAIL_SETUP.md) for detailed setup instructions.

### Manage Passwords

1. Click "Add Password" to save a new password
2. Use the password generator to create strong passwords
3. Search and filter passwords by category
4. Edit or delete passwords as needed

## Security Features

- **AES-256-GCM Encryption**: Industry-standard 256-bit encryption for all sensitive data
  - Key derivation: PBKDF2 with SHA-256 (100,000 iterations)
  - Encryption mode: AES-GCM (Galois/Counter Mode)
  - Key length: 256 bits (32 bytes)
  - See [ENCRYPTION.md](./ENCRYPTION.md) for detailed information
- **Client-Side Encryption**: All passwords are encrypted before being sent to the server
- **PBKDF2 Key Derivation**: Master password is used with a salt to derive encryption keys
- **Row Level Security**: Database-level access control
- **MFA Support**: Multiple MFA methods for enhanced security
- **Secure Sessions**: Session management with Supabase Auth

## Development Notes

- Master passwords are never stored, only hashed
- Encryption keys are derived client-side
- Passwords are encrypted/decrypted in the browser
- MFA codes are hashed before storage
- All API routes validate user authentication

## Production Considerations

- Use HTTPS in production
- Configure proper email provider (SMTP) for Email MFA (see SUPABASE_EMAIL_SETUP.md)
- Implement rate limiting on auth endpoints
- Add logging and monitoring
- Set up backup and recovery procedures
- Consider using a hardware security module (HSM) for key management

## License

MIT

