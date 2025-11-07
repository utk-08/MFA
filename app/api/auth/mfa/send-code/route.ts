import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { generateMFACode, hashMFACode } from '@/lib/mfa'
import { decryptWithPassword } from '@/lib/encryption'

export async function POST(request: NextRequest) {
  try {
    const { mfaToken, masterPassword } = await request.json()

    if (!mfaToken) {
      return NextResponse.json(
        { error: 'MFA token is required' },
        { status: 400 }
      )
    }

    const supabase = createServiceClient()

    // Get MFA session
    const { data: mfaSession, error: sessionError } = await supabase
      .from('mfa_sessions')
      .select('*')
      .eq('token', mfaToken)
      .single()

    if (sessionError || !mfaSession) {
      return NextResponse.json(
        { error: 'Invalid MFA session' },
        { status: 400 }
      )
    }

    // Get user record
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', mfaSession.user_id)
      .single()

    if (userError || !user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    const method = mfaSession.method || user.mfa_method

    // Generate and hash code
    const code = generateMFACode()
    const codeHash = await hashMFACode(code)

    // Update session with hashed code
    const expiresAt = new Date()
    expiresAt.setMinutes(expiresAt.getMinutes() + 10)

    await supabase
      .from('mfa_sessions')
      .update({
        code: codeHash,
        expires_at: expiresAt.toISOString(),
      })
      .eq('id', mfaSession.id)

    // Send code via email or SMS
    if (method === 'email' || method.includes('email')) {
      // Send email via Supabase
      const { error: emailError } = await supabase.auth.resend({
        type: 'signup',
        email: user.email,
        options: {
          data: {
            mfa_code: code,
          },
        },
      })

      // For development, we'll use a simple approach
      // In production, use Supabase's email service or custom SMTP
      console.log(`MFA Code for ${user.email}: ${code}`)

      if (emailError) {
        console.error('Email error:', emailError)
        // Continue anyway for development
      }
    }

    if (method === 'sms' || method.includes('sms')) {
      // Decrypt phone number
      if (!masterPassword) {
        return NextResponse.json(
          { error: 'Master password required for SMS' },
          { status: 400 }
        )
      }

      const encryptionKeySalt = user.encryption_key_salt

      if (!user.phone_number) {
        return NextResponse.json(
          { error: 'Phone number not configured' },
          { status: 400 }
        )
      }

      const phoneNumber = await decryptWithPassword(
        user.phone_number,
        masterPassword,
        encryptionKeySalt
      )

      // Send SMS via Supabase (requires Twilio or similar)
      // For development, log the code
      console.log(`MFA Code for ${phoneNumber}: ${code}`)

      // In production, use Supabase's SMS service
      // const { error: smsError } = await supabase.auth.signInWithOtp({
      //   phone: phoneNumber,
      //   options: {
      //     data: { mfa_code: code }
      //   }
      // })
    }

    return NextResponse.json({
      success: true,
      message: 'MFA code sent',
      // In development, return code for testing (remove in production)
      ...(process.env.NODE_ENV === 'development' && { code }),
    })
  } catch (error) {
    console.error('Send MFA code error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

