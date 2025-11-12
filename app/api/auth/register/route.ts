import { NextRequest, NextResponse } from 'next/server'
import { generateSalt } from '@/lib/encryption'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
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

    // Get environment variables
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { 
          error: 'Missing Supabase configuration. Please check your environment variables.',
          setupRequired: true
        },
        { status: 500 }
      )
    }

    // Create Supabase client with service role key (bypasses RLS)
    // Using createClient directly from @supabase/supabase-js ensures RLS is bypassed
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    // Check if user already exists
    const { data: existingUser, error: existingUserError } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle()

    if (existingUserError && existingUserError.code !== 'PGRST116') {
      console.error('Error checking existing user:', existingUserError)
      return NextResponse.json(
        { error: 'Failed to check if user exists', details: existingUserError.message },
        { status: 500 }
      )
    }

    if (existingUser) {
      return NextResponse.json(
        { error: 'User already exists' },
        { status: 400 }
      )
    }

    // Create auth user using Admin API (bypasses email confirmation)
    // Using admin.createUser ensures the user is immediately available in auth.users
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // Automatically confirm email when using admin API
    })

    if (authError || !authData.user) {
      console.error('Auth user creation error:', authError)
      return NextResponse.json(
        { error: authError?.message || 'Failed to create user' },
        { status: 400 }
      )
    }

    // Verify the user was created in auth.users
    // Sometimes there's a brief delay, so we'll verify it exists
    let userExists = false
    let retries = 0
    const maxRetries = 5
    
    while (!userExists && retries < maxRetries) {
      try {
        const { data: authUser } = await supabase.auth.admin.getUserById(authData.user.id)
        if (authUser?.user) {
          userExists = true
        } else {
          retries++
          if (retries < maxRetries) {
            // Wait 100ms before retrying
            await new Promise(resolve => setTimeout(resolve, 100))
          }
        }
      } catch (error) {
        retries++
        if (retries < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 100))
        }
      }
    }

    if (!userExists) {
      console.error('Auth user not found after creation:', authData.user.id)
      // Try to clean up
      try {
        await supabase.auth.admin.deleteUser(authData.user.id)
      } catch (cleanupError) {
        console.error('Cleanup error:', cleanupError)
      }
      return NextResponse.json(
        { error: 'Failed to create user. Please try again.' },
        { status: 500 }
      )
    }

    // Generate salt for encryption key (for session-based encryption)
    const encryptionKeySalt = await generateSalt()

    // Create user record in public.users table
    const { error: userError } = await supabase.from('users').insert({
      id: authData.user.id,
      email,
      encryption_key_salt: encryptionKeySalt,
      mfa_enabled: false,
    })

    if (userError) {
      console.error('User record creation error:', userError)
      console.error('Error details:', {
        code: userError.code,
        message: userError.message,
        details: userError.details,
        hint: userError.hint
      })
      
      // Rollback: delete auth user if user creation fails
      if (authData.user.id) {
        try {
          await supabase.auth.admin.deleteUser(authData.user.id)
          console.log('Rollback: Deleted auth user', authData.user.id)
        } catch (rollbackError: any) {
          console.error('Rollback error (auth user may remain):', rollbackError)
          // Continue even if rollback fails
        }
      }
      
      return NextResponse.json(
        { 
          error: 'Failed to create user record',
          details: userError.message,
          hint: userError.hint || 'Please check your database schema and RLS policies'
        },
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
    console.error('Error stack:', error.stack)
    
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
      { error: error.message || 'Internal server error', details: error.stack },
      { status: 500 }
    )
  }
}
