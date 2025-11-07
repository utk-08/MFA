import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { generateMFACode, hashMFACode } from '@/lib/mfa'
import { sendMFAEmail } from '@/lib/email'

export async function POST(request: NextRequest) {
  try {
    const { mfaToken, masterPassword } = await request.json()

    if (!mfaToken) {
      return NextResponse.json(
        { error: 'MFA token is required' },
        { status: 400 }
      )
    }

    let supabase
    try {
      supabase = createServiceClient()
    } catch (error: any) {
      return NextResponse.json(
        { 
          error: error.message || 'Supabase configuration error. Please check your environment variables.',
          setupRequired: true
        },
        { status: 500 }
      )
    }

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

    // Send code via email
    if (method === 'email' || method.includes('email')) {
      try {
        // Use email service to send MFA code
        const emailResult = await sendMFAEmail(user.email, code)

        if (!emailResult.success) {
          console.error('Email sending failed:', emailResult.error)
          
          // In development, always log the code for testing
          if (process.env.NODE_ENV === 'development') {
            console.log(`[DEV] MFA Code for ${user.email}: ${code}`)
            console.log(`[DEV] To send real emails, configure RESEND_API_KEY or SMTP in Supabase Dashboard`)
          }
        } else {
          console.log(`MFA email sent successfully to ${user.email}`)
        }
      } catch (error) {
        console.error('Email sending error:', error)
        // In development, log the code for testing
        if (process.env.NODE_ENV === 'development') {
          console.log(`[DEV] MFA Code for ${user.email}: ${code}`)
        }
      }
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

