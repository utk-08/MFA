import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyPassword } from '@/lib/encryption'
import { generateSessionToken } from '@/lib/mfa'

export async function POST(request: NextRequest) {
  try {
    const { email, password, masterPassword, mfaToken } = await request.json()

    if (!email || !password || !masterPassword) {
      return NextResponse.json(
        { error: 'Email, password, and master password are required' },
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

    // Authenticate with Supabase
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      )
    }

    // Get user record
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', authData.user.id)
      .single()

    if (userError || !user) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Verify master password
    const isValidMasterPassword = await verifyPassword(
      masterPassword,
      user.master_password_hash
    )

    if (!isValidMasterPassword) {
      return NextResponse.json(
        { error: 'Invalid master password' },
        { status: 401 }
      )
    }

    // Get encryption key salt (stored as plain text, used with master password for key derivation)
    const encryptionKeySalt = user.encryption_key_salt

    // Check if MFA is enabled
    if (user.mfa_enabled) {
      // Check if MFA token is provided and verified
      
      if (mfaToken) {
        // Check if MFA session is verified
        const { data: mfaSession } = await supabase
          .from('mfa_sessions')
          .select('*')
          .eq('token', mfaToken)
          .eq('user_id', user.id)
          .eq('verified', true)
          .single()

        if (mfaSession && new Date(mfaSession.expires_at) > new Date()) {
          // MFA already verified, proceed with login
          // Clean up MFA session
          await supabase
            .from('mfa_sessions')
            .delete()
            .eq('id', mfaSession.id)

          // Return session data
          return NextResponse.json({
            success: true,
            user: {
              id: user.id,
              email: user.email,
              mfaEnabled: user.mfa_enabled,
            },
            session: authData.session,
            encryptionKeySalt,
          })
        }
      }

      // Generate MFA session token
      const newMfaToken = generateSessionToken()

      // Store MFA session (expires in 10 minutes)
      const expiresAt = new Date()
      expiresAt.setMinutes(expiresAt.getMinutes() + 10)

      // Store auth session reference in MFA session (we'll store it in a custom field)
      // For now, we'll just create the MFA session
      const { error: sessionError } = await supabase
        .from('mfa_sessions')
        .insert({
          user_id: user.id,
          token: newMfaToken,
          method: user.mfa_method || 'totp',
          code: '', // Will be set when code is sent/verified
          expires_at: expiresAt.toISOString(),
          verified: false,
        })

      if (sessionError) {
        return NextResponse.json(
          { error: 'Failed to create MFA session' },
          { status: 500 }
        )
      }

      return NextResponse.json({
        requiresMFA: true,
        mfaToken: newMfaToken,
        mfaMethod: user.mfa_method,
        // Store session token for later use
        sessionToken: authData.session?.access_token,
      })
    }

    // Return session data
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        mfaEnabled: user.mfa_enabled,
      },
      session: authData.session,
      encryptionKeySalt,
    })
  } catch (error: any) {
    console.error('Login error:', error)
    
    // Check if it's an environment variable error
    if (error.message && error.message.includes('Missing Supabase')) {
      return NextResponse.json(
        { 
          error: error.message,
          setupRequired: true
        },
        { status: 500 }
      )
    }
    
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    )
  }
}

