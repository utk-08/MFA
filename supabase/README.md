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

1. Go to Authentication > Providers > Email in Supabase dashboard
2. Configure your email settings (you can use Supabase's built-in email service for development)
3. For production, configure a custom SMTP server

## SMS Configuration (for SMS MFA)

1. Go to Authentication > Providers > Phone in Supabase dashboard
2. Configure Twilio or another SMS provider
3. Add your API keys to the Supabase dashboard

