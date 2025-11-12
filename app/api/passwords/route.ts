import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { encryptWithSession, decryptWithSession, encryptWithStableKey, decryptWithStableKey } from '@/lib/encryption'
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

    // Fetch passwords from database for the authenticated user
    const { data: passwords, error: passwordsError } = await supabase
      .from('passwords')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (passwordsError) {
      console.error('Database fetch error:', passwordsError)
      return NextResponse.json(
        { error: 'Failed to fetch passwords from database' },
        { status: 500 }
      )
    }

    // Ensure we have a valid array (handle null case)
    if (!passwords) {
      return NextResponse.json({
        passwords: [],
      })
    }

    // Decrypt passwords - try both methods to handle old and new encryption
    const decryptedPasswords = await Promise.all(
      (passwords || []).map(async (password) => {
        let decryptedUsername: string | null = null
        let decryptedPassword: string | null = null
        let decryptedNotes: string | null = null
        let needsReencryption = false

        // Try stable key decryption first (for new passwords)
        try {
          decryptedUsername = await decryptWithStableKey(
            password.username,
            user.id,
            encryptionKeySalt
          )
          decryptedPassword = await decryptWithStableKey(
            password.password,
            user.id,
            encryptionKeySalt
          )
          if (password.notes) {
            decryptedNotes = await decryptWithStableKey(
              password.notes,
              user.id,
              encryptionKeySalt
            )
          }
        } catch (stableError) {
          // Try session-based decryption for old passwords (created in current session)
          try {
            decryptedUsername = await decryptWithSession(
              password.username,
              user.id,
              sessionToken,
              encryptionKeySalt
            )
            decryptedPassword = await decryptWithSession(
              password.password,
              user.id,
              sessionToken,
              encryptionKeySalt
            )
            if (password.notes) {
              decryptedNotes = await decryptWithSession(
                password.notes,
                user.id,
                sessionToken,
                encryptionKeySalt
              )
            }
            // If session-based worked, mark for re-encryption with stable key
            needsReencryption = true
          } catch (sessionError) {
            // Both methods failed - password was encrypted with a different session token
            console.error(`Decryption failed for password ${password.id} (title: ${password.title}):`, {
              stableError: stableError instanceof Error ? stableError.message : String(stableError),
              sessionError: sessionError instanceof Error ? sessionError.message : String(sessionError),
              note: 'Password may have been encrypted with a different session token. It needs to be re-encrypted.'
            })
            // Return password with error flag so user knows it exists but can't be decrypted
            return {
              id: password.id,
              title: password.title,
              username: null,
              password: null,
              websiteUrl: password.website_url,
              notes: null,
              category: password.category,
              createdAt: password.created_at,
              updatedAt: password.updated_at,
              decryptionError: true,
              needsReencryption: true,
            }
          }
        }

        // If we successfully decrypted with session-based, re-encrypt with stable key
        if (needsReencryption && decryptedUsername && decryptedPassword) {
          try {
            const reencryptedUsername = await encryptWithStableKey(
              decryptedUsername,
              user.id,
              encryptionKeySalt
            )
            const reencryptedPassword = await encryptWithStableKey(
              decryptedPassword,
              user.id,
              encryptionKeySalt
            )
            const reencryptedNotes = decryptedNotes
              ? await encryptWithStableKey(decryptedNotes, user.id, encryptionKeySalt)
              : null

            // Update password in database with stable key encryption
            await supabase
              .from('passwords')
              .update({
                username: reencryptedUsername,
                password: reencryptedPassword,
                notes: reencryptedNotes,
              })
              .eq('id', password.id)
              .eq('user_id', user.id)
          } catch (reencryptError) {
            console.error(`Failed to re-encrypt password ${password.id}:`, reencryptError)
            // Continue anyway - password is decrypted, just not re-encrypted yet
          }
        }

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

// GET - Fetch all passwords for the user from database (using access token in header)
// This endpoint should be called after user signs in to retrieve all passwords from the database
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

    // Get access token from header (required for password access after MFA verification)
    const accessToken = request.headers.get('x-access-token')

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Access token required' },
        { status: 400 }
      )
    }

    // Fetch passwords from database and return decrypted data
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

    // Encrypt password data using stable key (works across sessions)
    const encryptedUsername = await encryptWithStableKey(
      username,
      user.id,
      encryptionKeySalt
    )
    const encryptedPassword = await encryptWithStableKey(
      password,
      user.id,
      encryptionKeySalt
    )
    const encryptedNotes = notes
      ? await encryptWithStableKey(notes, user.id, encryptionKeySalt)
      : null

    // Insert password into database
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
      console.error('Database insert error:', insertError)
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

// PUT - Update an existing password (using password ID in request body)
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, title, username, password, websiteUrl, notes, category, accessToken } = body

    if (!id || !accessToken) {
      return NextResponse.json(
        { error: 'Password ID and access token are required' },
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

    // Check if password exists and belongs to user
    const { data: existingPassword, error: checkError } = await supabase
      .from('passwords')
      .select('id')
      .eq('id', id)
      .eq('user_id', user.id)
      .single()

    if (checkError || !existingPassword) {
      return NextResponse.json(
        { error: 'Password not found' },
        { status: 404 }
      )
    }

    // Prepare update data
    const updateData: any = {}

    if (title !== undefined) updateData.title = title
    if (websiteUrl !== undefined) updateData.website_url = websiteUrl || null
    if (category !== undefined) updateData.category = category || null

    // Encrypt sensitive data if provided using stable key (works across sessions)
    if (username !== undefined) {
      updateData.username = await encryptWithStableKey(
        username,
        user.id,
        encryptionKeySalt
      )
    }
    if (password !== undefined) {
      updateData.password = await encryptWithStableKey(
        password,
        user.id,
        encryptionKeySalt
      )
    }
    if (notes !== undefined) {
      updateData.notes = notes
        ? await encryptWithStableKey(notes, user.id, encryptionKeySalt)
        : null
    }

    // Update password in database
    const { data: updatedPassword, error: updateError } = await supabase
      .from('passwords')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single()

    if (updateError) {
      console.error('Database update error:', updateError)
      return NextResponse.json(
        { error: 'Failed to update password' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      password: {
        id: updatedPassword.id,
        title: updatedPassword.title,
        username: username !== undefined ? username : undefined,
        password: password !== undefined ? password : undefined,
        websiteUrl: updatedPassword.website_url,
        notes: notes !== undefined ? notes : undefined,
        category: updatedPassword.category,
        createdAt: updatedPassword.created_at,
        updatedAt: updatedPassword.updated_at,
      },
    })
  } catch (error) {
    console.error('Update password error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
