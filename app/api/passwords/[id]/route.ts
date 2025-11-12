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

// GET - Fetch a single password
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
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

    // Get password
    const { data: password, error: passwordError } = await supabase
      .from('passwords')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single()

    if (passwordError || !password) {
      return NextResponse.json(
        { error: 'Password not found' },
        { status: 404 }
      )
    }

    // Decrypt password data - try both methods to handle old and new encryption
    let decryptedUsername: string | null = null
    let decryptedPassword: string | null = null
    let decryptedNotes: string | null = null
    let needsReencryption = false

    try {
      // Try stable key decryption first (for new passwords)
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
        console.error(`Decryption failed for password ${id}:`, {
          stableError: stableError instanceof Error ? stableError.message : String(stableError),
          sessionError: sessionError instanceof Error ? sessionError.message : String(sessionError),
          note: 'Password may have been encrypted with a different session token.'
        })
        return NextResponse.json(
          { 
            error: 'Failed to decrypt password data. This password was encrypted with a different session and cannot be decrypted. Please delete and recreate it.',
            decryptionError: true,
            needsReencryption: true
          },
          { status: 500 }
        )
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
          .eq('id', id)
          .eq('user_id', user.id)
      } catch (reencryptError) {
        console.error(`Failed to re-encrypt password ${id}:`, reencryptError)
        // Continue anyway - password is decrypted, just not re-encrypted yet
      }
    }

    return NextResponse.json({
      id: password.id,
      title: password.title,
      username: decryptedUsername,
      password: decryptedPassword,
      websiteUrl: password.website_url,
      notes: decryptedNotes,
      category: password.category,
      createdAt: password.created_at,
      updatedAt: password.updated_at,
    })
  } catch (error) {
    console.error('Get password error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT - Update a password
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { title, username, password, websiteUrl, notes, category, accessToken } =
      await request.json()

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Access token required for password access' },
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

    // Update password
    const { data: updatedPassword, error: updateError } = await supabase
      .from('passwords')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single()

    if (updateError) {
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

// DELETE - Delete a password
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    
    // Parse request body
    let body: any = {}
    try {
      body = await request.json()
    } catch (parseError) {
      // Body might be empty or invalid JSON
      console.log('No body or invalid JSON in DELETE request, trying empty body')
    }
    
    const accessToken = body.accessToken

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Access token required for password access' },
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

    // Verify access token
    const isValidToken = await verifyPasswordAccessToken(supabase, user.id, accessToken)
    if (!isValidToken) {
      return NextResponse.json(
        { error: 'Invalid or expired access token' },
        { status: 401 }
      )
    }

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

    // Delete password from database
    const { error: deleteError } = await supabase
      .from('passwords')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (deleteError) {
      console.error('Database delete error:', deleteError)
      return NextResponse.json(
        { error: 'Failed to delete password from database', details: deleteError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Password deleted successfully',
    })
  } catch (error) {
    console.error('Delete password error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    )
  }
}
