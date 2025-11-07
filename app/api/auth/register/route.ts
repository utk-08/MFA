import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { hashPassword, generateSalt, encryptWithPassword } from '@/lib/encryption'

export async function POST(request: NextRequest) {
  try {
    const { email, password, masterPassword } = await request.json()

    if (!email || !password || !masterPassword) {
      return NextResponse.json(
        { error: 'Email, password, and master password are required' },
        { status: 400 }
      )
    }

    // Validate password strength
    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters long' },
        { status: 400 }
      )
    }

    if (masterPassword.length < 8) {
      return NextResponse.json(
        { error: 'Master password must be at least 8 characters long' },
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

    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single()

    if (existingUser) {
      return NextResponse.json(
        { error: 'User already exists' },
        { status: 400 }
      )
    }

    // Create auth user in Supabase
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: authError?.message || 'Failed to create user' },
        { status: 400 }
      )
    }

    // Hash master password
    const masterPasswordHash = await hashPassword(masterPassword)

    // Generate salt for encryption key (store as-is, it's already random)
    const encryptionKeySalt = await generateSalt()

    // Create user record in public.users table
    const { error: userError } = await supabase.from('users').insert({
      id: authData.user.id,
      email,
      master_password_hash: masterPasswordHash,
      encryption_key_salt: encryptionKeySalt,
      mfa_enabled: false,
    })

    if (userError) {
      // Rollback: delete auth user if user creation fails
      await supabase.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json(
        { error: 'Failed to create user record' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      user: {
        id: authData.user.id,
        email: authData.user.email,
      },
    })
  } catch (error: any) {
    console.error('Registration error:', error)
    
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

