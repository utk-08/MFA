import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { encryptWithSession, decryptWithSession } from '@/lib/encryption'
import { isCodeExpired } from '@/lib/mfa'

// Helper function to verify access token for password access
async function verifyPasswordAccessToken(
  supabase: any,
  userId: string,
  accessToken: string
): Promise<boolean> {
  if (!accessToken) {
    return false
  }

  // Find the token in database
  const { data: token, error: fetchError } = await supabase
    .from('temporary_access_tokens')
    .select('*')
    .eq('user_id', userId)
    .eq('token', accessToken)
    .eq('used', false)
    .single()

  if (fetchError || !token) {
    return false
  }

  // Check if token is expired
  if (isCodeExpired(token.expires_at)) {
    return false
  }

  // DO NOT mark token as used - it should remain valid for the session
  // This allows multiple password operations within the same MFA session
  return true
}

// Helper function to fetch passwords with access token
async function handleFetchPasswordsWithToken(request: NextRequest, accessToken: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const { data: { session } } = await supabase.auth.getSession()

    if (!user || !session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Verify access token
    const isValidToken = await verifyPasswordAccessToken(supabase, user.id, accessToken)
    if (!isValidToken) {
      return NextResponse.json(
        { error: 'Invalid or expired access token' },
        { status: 401 }
      )
    }

    // Get user record for encryption salt
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('encryption_key_salt')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    const encryptionKeySalt = userData.encryption_key_salt
    const sessionToken = session.access_token

    // Get passwords
    const { data: passwords, error: passwordsError } = await supabase
      .from('passwords')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (passwordsError) {
      return NextResponse.json(
        { error: 'Failed to fetch passwords' },
        { status: 500 }
      )
    }

    // Decrypt passwords using session-based encryption
    const decryptedPasswords = await Promise.all(
      (passwords || []).map(async (password) => {
        try {
          const decryptedUsername = await decryptWithSession(
            password.username,
            user.id,
            sessionToken,
            encryptionKeySalt
          )
          const decryptedPassword = await decryptWithSession(
            password.password,
            user.id,
            sessionToken,
            encryptionKeySalt
          )
          const decryptedNotes = password.notes
            ? await decryptWithSession(
                password.notes,
                user.id,
                sessionToken,
                encryptionKeySalt
              )
            : null

          return {
            id: password.id,
            title: password.title,
            username: decryptedUsername,
            password: decryptedPassword,
            websiteUrl: password.website_url,
            notes: decryptedNotes,
            category: password.category,
            createdAt: password.created_at,
            updatedAt: password.updated_at,
          }
        } catch (error) {
          console.error('Decryption error:', error)
          return null
        }
      })
    )

    return NextResponse.json({
      passwords: decryptedPasswords.filter((p) => p !== null),
    })
  } catch (error) {
    console.error('Fetch passwords error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET - Fetch all passwords for the user (using access token in header)
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const { data: { session } } = await supabase.auth.getSession()

    if (!user || !session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get access token from header
    const accessToken = request.headers.get('x-access-token')

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Access token required' },
        { status: 400 }
      )
    }

    return await handleFetchPasswordsWithToken(request, accessToken)
  } catch (error) {
    console.error('Get passwords error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Create a new password
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, username, password, websiteUrl, notes, category, accessToken } = body

    // This is a create password request
    if (!title || !username || !password || !accessToken) {
      return NextResponse.json(
        { error: 'Title, username, password, and access token are required' },
        { status: 400 }
      )
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    const { data: { session } } = await supabase.auth.getSession()

    if (!user || !session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Verify access token
    const isValidToken = await verifyPasswordAccessToken(supabase, user.id, accessToken)
    if (!isValidToken) {
      return NextResponse.json(
        { error: 'Invalid or expired access token' },
        { status: 401 }
      )
    }

    // Get user record for encryption salt
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('encryption_key_salt')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    const encryptionKeySalt = userData.encryption_key_salt
    const sessionToken = session.access_token

    // Encrypt password data using session-based encryption
    const encryptedUsername = await encryptWithSession(
      username,
      user.id,
      sessionToken,
      encryptionKeySalt
    )
    const encryptedPassword = await encryptWithSession(
      password,
      user.id,
      sessionToken,
      encryptionKeySalt
    )
    const encryptedNotes = notes
      ? await encryptWithSession(notes, user.id, sessionToken, encryptionKeySalt)
      : null

    // Insert password
    const { data: newPassword, error: insertError } = await supabase
      .from('passwords')
      .insert({
        user_id: user.id,
        title,
        username: encryptedUsername,
        password: encryptedPassword,
        website_url: websiteUrl || null,
        notes: encryptedNotes,
        category: category || null,
      })
      .select()
      .single()

    if (insertError) {
      return NextResponse.json(
        { error: 'Failed to create password' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      password: {
        id: newPassword.id,
        title: newPassword.title,
        username,
        password,
        websiteUrl: newPassword.website_url,
        notes,
        category: newPassword.category,
        createdAt: newPassword.created_at,
        updatedAt: newPassword.updated_at,
      },
    })
  } catch (error) {
    console.error('Create password error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
