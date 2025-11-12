/**
 * Email service for sending MFA codes and password access codes
 * Uses Resend API via official SDK
 */

import { Resend } from 'resend'

// Initialize Resend client
const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null

// Get from email address, default to onboarding@resend.dev
const getFromEmail = (): string => {
  return process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev'
}

interface EmailOptions {
  to: string
  subject: string
  html: string
}

/**
 * Send email using Resend SDK
 */
export async function sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
  // Check if Resend is configured
  if (!resend) {
    // In development, log the email content for testing
    if (process.env.NODE_ENV === 'development') {
      console.log('📧 [DEV] Email service not configured. Email content:')
      console.log('To:', options.to)
      console.log('Subject:', options.subject)
      console.log('HTML:', options.html)
      return { success: false, error: 'Email service not configured. Set RESEND_API_KEY in your environment variables.' }
    }
    
    console.error('Email service not configured. Set RESEND_API_KEY in your environment variables.')
    return { success: false, error: 'Email service not configured. Set RESEND_API_KEY or configure SMTP in Supabase.' }
  }

  try {
    const { data, error } = await resend.emails.send({
      from: getFromEmail(),
      to: options.to,
      subject: options.subject,
      html: options.html,
    })

    if (error) {
      console.error('Resend API error:', error)
      return { 
        success: false, 
        error: error.message || 'Failed to send email' 
      }
    }

    if (data) {
      console.log(`✅ Email sent successfully to ${options.to} (ID: ${data.id})`)
      return { success: true }
    }

    return { success: false, error: 'Unknown error occurred while sending email' }
  } catch (error: any) {
    console.error('Resend SDK error:', error)
    return { 
      success: false, 
      error: error?.message || 'Failed to send email' 
    }
  }
}

/**
 * Send MFA verification code email (for login MFA)
 * Expires in 10 minutes
 */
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
          <p>Hello,</p>
          <p>Your Multi-Factor Authentication verification code for logging into your account is:</p>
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

/**
 * Send password access code email (for accessing encrypted passwords)
 * Expires in 5 minutes
 */
export async function sendPasswordAccessEmail(email: string, code: string): Promise<{ success: boolean; error?: string }> {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Access Code</title>
      </head>
      <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">🔑 Password Access Code</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
          <p>Hello,</p>
          <p>You requested access to your encrypted passwords. Your access code is:</p>
          <div style="background: white; border: 2px dashed #667eea; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0;">
            <h2 style="color: #667eea; font-size: 32px; letter-spacing: 8px; margin: 0; font-family: monospace;">${code}</h2>
          </div>
          <p><strong>This code will expire in 5 minutes.</strong></p>
          <p style="color: #666; font-size: 14px;">Use this code to access your encrypted passwords. If you didn't request this code, please ignore this email and consider securing your account.</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
          <p style="color: #999; font-size: 12px; text-align: center;">This is an automated message from Password Manager. Please do not reply to this email.</p>
        </div>
      </body>
    </html>
  `

  return sendEmail({
    to: email,
    subject: 'Your Password Access Code',
    html,
  })
}
