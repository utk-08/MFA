import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { encryptWithSession, decryptWithSession } from '@/lib/encryption'
import { verifyMFACode, isCodeExpired } from '@/lib/mfa'

// Helper function to verify MFA code for password access
async function verifyPasswordAccessCode(
  supabase: any,
  userId: string,
  mfaCode: string
): Promise<boolean> {
  if (!mfaCode) {
    return false
  }

  // Find the code in database
  const { data: accessCodes, error: fetchError } = await supabase
    .from('password_access_codes')
    .select('*')
    .eq('user_id', userId)
    .eq('used', false)
    .order('created_at', { ascending: false })
    .limit(10)

  if (fetchError || !accessCodes) {
    return false
  }

  // Find matching code
  for (const accessCode of accessCodes) {
    // Check if expired
    if (isCodeExpired(accessCode.expires_at)) {
      continue
    }

    // Verify code hash
    const isValid = await verifyMFACode(mfaCode, accessCode.code_hash)
    if (isValid) {
      // Mark code as used
      await supabase
        .from('password_access_codes')
        .update({ used: true })
        .eq('id', accessCode.id)
      return true
    }
  }

  return false
}

// Helper function to fetch passwords
async function handleFetchPasswords(request: NextRequest, mfaCode: string) {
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

    // Verify MFA code
    const isValidCode = await verifyPasswordAccessCode(supabase, user.id, mfaCode)
    if (!isValidCode) {
      return NextResponse.json(
        { error: 'Invalid or expired MFA code' },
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

// GET - Fetch all passwords for the user
// Note: Using POST for password access to securely pass MFA code in body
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

    // For GET requests, MFA code should be in query params (less secure but works)
    // Better to use POST for password operations
    const { searchParams } = new URL(request.url)
    const mfaCode = searchParams.get('mfaCode')

    if (!mfaCode) {
      return NextResponse.json(
        { error: 'MFA code required for password access' },
        { status: 400 }
      )
    }

    // Verify MFA code
    const isValidCode = await verifyPasswordAccessCode(supabase, user.id, mfaCode)
    if (!isValidCode) {
      return NextResponse.json(
        { error: 'Invalid or expired MFA code' },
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
    console.error('Get passwords error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// POST - Fetch passwords (with MFA code in body) or Create a new password
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { title, username, password, websiteUrl, notes, category, mfaCode } = body

    // If only mfaCode is provided, this is a password fetch request
    if (mfaCode && !title && !username && !password) {
      return handleFetchPasswords(request, mfaCode)
    }

    // Otherwise, this is a create password request
    if (!title || !username || !password || !mfaCode) {
      return NextResponse.json(
        { error: 'Title, username, password, and MFA code are required' },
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

    // Verify MFA code
    const isValidCode = await verifyPasswordAccessCode(supabase, user.id, mfaCode)
    if (!isValidCode) {
      return NextResponse.json(
        { error: 'Invalid or expired MFA code' },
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
