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
      .select('email, mfa_enabled')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Generate 6-digit code
    const code = generateMFACode()
    const codeHash = await hashMFACode(code)

    // Set expiration (5 minutes)
    const expiresAt = new Date()
    expiresAt.setMinutes(expiresAt.getMinutes() + 5)

    // Store code in database
    const { error: insertError } = await supabase
      .from('password_access_codes')
      .insert({
        user_id: user.id,
        code: code, // Store plain code for email, hash for verification
        code_hash: codeHash,
        expires_at: expiresAt.toISOString(),
        used: false,
      })

    if (insertError) {
      console.error('Failed to store password access code:', insertError)
      return NextResponse.json(
        { error: 'Failed to generate access code' },
        { status: 500 }
      )
    }

    // Send email with code
    const emailResult = await sendMFAEmail(userData.email, code)

    if (!emailResult.success) {
      // Still return success if email fails (for development)
      // In production, you might want to handle this differently
      console.error('Failed to send email:', emailResult.error)
    }

    // In development, return the code for testing
    // In production, remove this
    if (process.env.NODE_ENV === 'development') {
      return NextResponse.json({
        success: true,
        message: 'Password access code sent to email',
        code: code, // Remove in production
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Password access code sent to email',
    })
  } catch (error) {
    console.error('Request password access error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

