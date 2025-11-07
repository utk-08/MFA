# Supabase Database Setup

## Instructions

1. Create a new Supabase project at https://supabase.com
2. Go to the SQL Editor in your Supabase dashboard
3. Run the SQL from `schema.sql` to create the necessary tables and policies
4. Copy your Supabase URL and anon key from Settings > API
5. Copy your service role key from Settings > API (keep this secret!)
6. Add these to your `.env.local` file:

```
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

## Email Configuration (for Email MFA)

See [../SUPABASE_EMAIL_SETUP.md](../SUPABASE_EMAIL_SETUP.md) for detailed email setup instructions.

### Quick Setup:

1. Go to Supabase Dashboard → Settings → Auth → SMTP Settings
2. Enable Custom SMTP
3. Configure your SMTP provider (Resend, SendGrid, etc.)
4. Test email sending

For development, MFA codes are logged to the console.

