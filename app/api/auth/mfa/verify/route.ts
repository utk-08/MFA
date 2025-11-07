import { NextRequest, NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { verifyTOTPToken, verifyMFACode, isCodeExpired, generateSessionToken } from '@/lib/mfa'
import { decryptWithPassword } from '@/lib/encryption'

export async function POST(request: NextRequest) {
  try {
    const { code, mfaToken, masterPassword } = await request.json()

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

    let isValid = false
    const method = mfaSession.method || user.mfa_method

    // Verify based on method
    if (method === 'totp' || method.includes('totp')) {
      // Decrypt TOTP secret
      const totpSecret = await decryptWithPassword(
        user.totp_secret!,
        masterPassword,
        encryptionKeySalt
      )
      isValid = verifyTOTPToken(code, totpSecret)
    } else if (method === 'email') {
      // Verify code from session
      if (mfaSession.code) {
        isValid = await verifyMFACode(code, mfaSession.code)
      }
    } else if (method === 'totp+email') {
      // For combined method, try both
      let totpValid = false
      let emailValid = false
      
      // Try TOTP first
      if (user.totp_secret) {
        try {
          const totpSecret = await decryptWithPassword(
            user.totp_secret,
            masterPassword,
            encryptionKeySalt
          )
          totpValid = verifyTOTPToken(code, totpSecret)
        } catch (error) {
          // TOTP verification failed, try email
        }
      }
      
      // Try email code
      if (mfaSession.code) {
        emailValid = await verifyMFACode(code, mfaSession.code)
      }
      
      isValid = totpValid || emailValid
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

    // For login flow, we need to get the session from Supabase auth
    // Since we already authenticated, we'll use the service client to get user session
    // In a real app, you'd store the session token from the initial login attempt
    // For now, we'll return the encryption salt and let the client handle the redirect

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
    const { code, masterPassword } = await request.json()

    if (!code || !masterPassword) {
      return NextResponse.json(
        { error: 'Code and master password are required' },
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

    // Get encryption key salt
    const encryptionKeySalt = userData.encryption_key_salt

    let isValid = false
    const method = userData.mfa_method

    // Verify based on method
    if (method === 'totp' || method?.includes('totp')) {
      if (!userData.totp_secret) {
        return NextResponse.json(
          { error: 'TOTP secret not found' },
          { status: 400 }
        )
      }
      // Decrypt TOTP secret
      const totpSecret = await decryptWithPassword(
        userData.totp_secret,
        masterPassword,
        encryptionKeySalt
      )
      isValid = verifyTOTPToken(code, totpSecret)
    } else {
      return NextResponse.json(
        { error: 'Invalid MFA method for setup verification' },
        { status: 400 }
      )
    }

    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid MFA code' },
        { status: 401 }
      )
    }

    // Enable MFA
    const { error: updateError } = await supabase
      .from('users')
      .update({ mfa_enabled: true })
      .eq('id', user.id)

    if (updateError) {
      return NextResponse.json(
        { error: 'Failed to enable MFA' },
        { status: 500 }
      )
    }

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

