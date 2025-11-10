import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { verifyMFACode, isCodeExpired } from '@/lib/mfa'

export async function POST(request: NextRequest) {
  try {
    const { code, mfaToken } = await request.json()

    if (!code || !mfaToken) {
      return NextResponse.json(
        { error: 'Code and MFA token are required' },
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

    // Check if session is expired
    if (isCodeExpired(mfaSession.expires_at)) {
      return NextResponse.json(
        { error: 'MFA session expired' },
        { status: 400 }
      )
    }

    // Check if already verified
    if (mfaSession.verified) {
      return NextResponse.json(
        { error: 'MFA session already verified' },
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

    // Get encryption key salt
    const encryptionKeySalt = user.encryption_key_salt

    // Verify email code
    let isValid = false
    if (mfaSession.method === 'email' && mfaSession.code) {
      isValid = await verifyMFACode(code, mfaSession.code)
    }

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid MFA code' },
        { status: 401 }
      )
    }

    // Mark session as verified
    await supabase
      .from('mfa_sessions')
      .update({ verified: true })
      .eq('id', mfaSession.id)

    // Enable MFA if this is during setup
    if (!user.mfa_enabled) {
      await supabase
        .from('users')
        .update({ mfa_enabled: true })
        .eq('id', user.id)
    }

    return NextResponse.json({
      success: true,
      verified: true,
      user: {
        id: user.id,
        email: user.email,
        mfaEnabled: user.mfa_enabled || true,
      },
      encryptionKeySalt,
    })
  } catch (error) {
    console.error('MFA verify error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Verify during setup (enables MFA after verification)
export async function PUT(request: NextRequest) {
  try {
    const { code } = await request.json()

    if (!code) {
      return NextResponse.json(
        { error: 'Code is required' },
        { status: 400 }
      )
    }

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
      .select('*')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // For email MFA setup, we need to get the code from mfa_sessions
    // This should be called after sending the code
    const { data: mfaSession } = await supabase
      .from('mfa_sessions')
      .select('*')
      .eq('user_id', user.id)
      .eq('verified', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (!mfaSession || !mfaSession.code) {
      return NextResponse.json(
        { error: 'No pending MFA verification found' },
        { status: 400 }
      )
    }

    // Verify code
    const isValid = await verifyMFACode(code, mfaSession.code)

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid MFA code' },
        { status: 401 }
      )
    }

    // Enable MFA
    const { error: updateError } = await supabase
      .from('users')
      .update({ mfa_enabled: true, mfa_method: 'email' })
      .eq('id', user.id)

    if (updateError) {
      return NextResponse.json(
        { error: 'Failed to enable MFA' },
        { status: 500 }
      )
    }

    // Mark session as verified
    await supabase
      .from('mfa_sessions')
      .update({ verified: true })
      .eq('id', mfaSession.id)

    return NextResponse.json({
      success: true,
      message: 'MFA enabled successfully',
    })
  } catch (error) {
    console.error('MFA setup verify error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
