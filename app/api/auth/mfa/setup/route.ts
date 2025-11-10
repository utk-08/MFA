import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateMFACode, hashMFACode } from '@/lib/mfa'
import { sendMFAEmail } from '@/lib/email'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get user record
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('email')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Generate verification code
    const code = generateMFACode()
    const codeHash = await hashMFACode(code)

    // Store code in mfa_sessions for verification
    const expiresAt = new Date()
    expiresAt.setMinutes(expiresAt.getMinutes() + 10)

    const { error: sessionError } = await supabase
      .from('mfa_sessions')
      .insert({
        user_id: user.id,
        token: crypto.randomUUID(),
        method: 'email',
        code: codeHash,
        expires_at: expiresAt.toISOString(),
        verified: false,
      })

    if (sessionError) {
      return NextResponse.json(
        { error: 'Failed to create MFA session' },
        { status: 500 }
      )
    }

    // Send email with code
    const emailResult = await sendMFAEmail(userData.email, code)

    if (!emailResult.success) {
      console.error('Failed to send email:', emailResult.error)
      // In development, still return success with code
      if (process.env.NODE_ENV === 'development') {
        return NextResponse.json({
          success: true,
          message: 'MFA setup initiated. Check your email for the verification code.',
          code: code, // Only in development
        })
      }
    }

    return NextResponse.json({
      success: true,
      message: 'MFA setup initiated. Check your email for the verification code.',
      // In development, return code for testing
      ...(process.env.NODE_ENV === 'development' && { code }),
    })
  } catch (error) {
    console.error('MFA setup error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
