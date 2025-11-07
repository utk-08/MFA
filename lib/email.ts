/**
 * Email service for sending MFA codes
 * Supports Resend API or Supabase SMTP
 */

interface EmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  // Option 1: Use Resend API (if RESEND_API_KEY is set)
  if (process.env.RESEND_API_KEY) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'noreply@resend.dev',
          to: options.to,
          subject: options.subject,
          html: options.html,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        console.error('Resend API error:', data)
        return { success: false, error: data.message || 'Failed to send email' }
      }

      return { success: true }
    } catch (error: any) {
      console.error('Resend API error:', error)
      return { success: false, error: error.message }
    }
  }

  // Option 2: Use Supabase SMTP (configured in Dashboard)
  // Note: Supabase doesn't provide a direct API for custom emails
  // You need to use Edge Functions or configure SMTP and use a service
  // For now, we'll log the email content
  console.log('Email service not configured. Email content:')
  console.log('To:', options.to)
  console.log('Subject:', options.subject)
  console.log('HTML:', options.html)

  return { success: false, error: 'Email service not configured. Set RESEND_API_KEY or configure SMTP in Supabase.' }
}

export async function sendMFAEmail(email: string, code: string): Promise<{ success: boolean; error?: string }> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>MFA Verification Code</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">🔐 MFA Verification Code</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
          <p>Your Multi-Factor Authentication verification code is:</p>
          <div style="background: white; border: 2px dashed #667eea; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
            <h2 style="color: #667eea; font-size: 32px; letter-spacing: 8px; margin: 0; font-family: monospace;">${code}</h2>
          </div>
          <p><strong>This code will expire in 10 minutes.</strong></p>
          <p style="color: #666; font-size: 14px;">If you didn't request this code, please ignore this email. Your account remains secure.</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">This is an automated message from Password Manager. Please do not reply to this email.</p>
        </div>
      </body>
    </html>
  `

  return sendEmail({
    to: email,
    subject: 'Your MFA Verification Code',
    html,
  })
}

