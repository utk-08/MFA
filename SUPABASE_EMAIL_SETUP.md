# Supabase Email Setup for MFA

This guide will help you configure Supabase to send MFA verification emails.

## Option 1: Use Supabase's Built-in Email (Recommended for Development)

Supabase includes a built-in email service for development, but it has limitations. For production, you should use a custom SMTP provider.

### For Development:

1. Go to your Supabase Dashboard
2. Navigate to **Authentication** → **Providers** → **Email**
3. The built-in email service is enabled by default
4. Check your Supabase logs to see emails (they won't actually be sent, but the codes will be logged)

### Limitations:

- Built-in email only works for Supabase Auth emails (signup, password reset, etc.)
- Custom MFA emails require SMTP configuration

## Option 2: Configure Custom SMTP (Recommended for Production)

### Step 1: Choose an Email Provider

Popular options:
- **Resend** (Recommended - Free tier available)
- **SendGrid** (Free tier: 100 emails/day)
- **Mailgun** (Free tier: 5,000 emails/month)
- **AWS SES** (Pay-as-you-go)
- **Gmail SMTP** (For testing only)

### Step 2: Get SMTP Credentials

Example with Resend:
1. Sign up at [resend.com](https://resend.com)
2. Create an API key
3. Verify your domain (or use their test domain)
4. Get your SMTP credentials from the dashboard

### Step 3: Configure SMTP in Supabase

1. Go to your Supabase Dashboard
2. Navigate to **Settings** → **Auth** → **SMTP Settings**
3. Enable **Custom SMTP**
4. Enter your SMTP credentials:

```
SMTP Host: smtp.resend.com (or your provider's SMTP host)
SMTP Port: 587 (or 465 for SSL)
SMTP User: resend (or your SMTP username)
SMTP Password: your_api_key (or SMTP password)
Sender Email: noreply@yourdomain.com
Sender Name: Password Manager
```

### Step 4: Test Email Configuration

1. Go to **Authentication** → **Users**
2. Try sending a password reset email to test your SMTP configuration
3. Check if the email arrives in your inbox

## Option 3: Use Supabase Edge Functions with Email Service

For more control, you can create a Supabase Edge Function to send emails using services like Resend.

### Step 1: Create Edge Function

1. Install Supabase CLI:
   ```bash
   npm install -g supabase
   ```

2. Initialize Supabase in your project:
   ```bash
   supabase init
   ```

3. Create a new function:
   ```bash
   supabase functions new send-mfa-email
   ```

4. Implement the function (example with Resend):

```typescript
// supabase/functions/send-mfa-email/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

serve(async (req) => {
  try {
    const { email, code } = await req.json()

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: 'noreply@yourdomain.com',
        to: email,
        subject: 'Your MFA Verification Code',
        html: `
          <h2>Your MFA Verification Code</h2>
          <p>Your verification code is: <strong>${code}</strong></p>
          <p>This code will expire in 10 minutes.</p>
          <p>If you didn't request this code, please ignore this email.</p>
        `,
      }),
    })

    const data = await response.json()

    return new Response(
      JSON.stringify({ success: true, data }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
```

5. Deploy the function:
   ```bash
   supabase functions deploy send-mfa-email --no-verify-jwt
   ```

6. Set the API key as a secret:
   ```bash
   supabase secrets set RESEND_API_KEY=your_api_key_here
   ```

## Option 4: Use Resend API Directly (Recommended - Already Implemented!)

The app already includes Resend email support! Just configure your API key.

### Step 1: Install Resend Package

```bash
npm install resend
```

### Step 2: Get Resend API Key

1. Sign up at [resend.com](https://resend.com)
2. Create an API key
3. Verify your domain (optional, you can use their test domain)

### Step 3: Configure Environment Variables

Add to your `.env.local` file:

```env
RESEND_API_KEY=re_your_api_key_here
RESEND_FROM_EMAIL=noreply@yourdomain.com
```

**Note**: The email service is already implemented in `lib/email.ts`. Just add your API key!

```typescript
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function sendMFAEmail(email: string, code: string) {
  try {
    const { data, error } = await resend.emails.send({
      from: 'noreply@yourdomain.com',
      to: email,
      subject: 'Your MFA Verification Code',
      html: `
        <h2>Your MFA Verification Code</h2>
        <p>Your verification code is: <strong>${code}</strong></p>
        <p>This code will expire in 10 minutes.</p>
        <p>If you didn't request this code, please ignore this email.</p>
      `,
    })

    if (error) {
      console.error('Error sending email:', error)
      return { success: false, error }
    }

    return { success: true, data }
  } catch (error) {
    console.error('Error sending email:', error)
    return { success: false, error }
  }
}
```

### Step 4: Test Email Sending

1. Restart your development server
2. Enable Email MFA in the app
3. Try logging in
4. Check your email inbox for the MFA code

**That's it!** The email service is already integrated and ready to use.

## Recommended Setup for Production

### ✅ Easiest: Use Resend API (Already Implemented!)

1. **Sign up for Resend** at [resend.com](https://resend.com)
2. **Get your API key** from the dashboard
3. **Add to `.env.local`**:
   ```env
   RESEND_API_KEY=re_your_api_key_here
   RESEND_FROM_EMAIL=noreply@yourdomain.com
   ```
4. **Restart your server** - That's it!

### Alternative: Configure SMTP in Supabase

1. **Use Resend** or another email provider
2. **Configure SMTP in Supabase** Dashboard (Settings → Auth → SMTP Settings)
3. **Verify your domain** with your email provider
4. **Test email sending** before going to production

**Note**: The app is configured to use Resend by default. Just add your API key!

## Testing Email in Development

In development mode, the app will:
1. Log the MFA code to the console
2. Show the code in an alert (if enabled)
3. Return the code in the API response (development only)

To test:
1. Enable MFA with email method
2. Try logging in
3. Check the browser console or server logs for the MFA code
4. Enter the code to complete login

## Troubleshooting

### Emails not sending?

1. Check Supabase logs: Dashboard → Logs → Postgres Logs
2. Verify SMTP credentials are correct
3. Check if your email provider requires domain verification
4. Ensure the sender email is verified in your email provider
5. Check spam folder

### Development mode issues?

1. The app logs codes to console in development
2. Check browser console for MFA codes
3. Check server logs for email sending attempts

### SMTP connection errors?

1. Verify SMTP host and port are correct
2. Check if your firewall blocks SMTP ports
3. Try using port 587 (TLS) instead of 465 (SSL)
4. Verify credentials are correct

## Security Notes

- Never commit email API keys to version control
- Use environment variables for all sensitive credentials
- Verify your domain with your email provider
- Use TLS/SSL for SMTP connections
- Rate limit email sending to prevent abuse
- Monitor email sending for suspicious activity

