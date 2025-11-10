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

    // For GET requests, MFA code should be in query params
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

    // Decrypt password data using session-based encryption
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
      ? await decryptWithSession(password.notes, user.id, sessionToken, encryptionKeySalt)
      : null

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
    const { title, username, password, websiteUrl, notes, category, mfaCode } =
      await request.json()

    if (!mfaCode) {
      return NextResponse.json(
        { error: 'MFA code required for password access' },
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

    // Encrypt sensitive data if provided using session-based encryption
    if (username !== undefined) {
      updateData.username = await encryptWithSession(
        username,
        user.id,
        sessionToken,
        encryptionKeySalt
      )
    }
    if (password !== undefined) {
      updateData.password = await encryptWithSession(
        password,
        user.id,
        sessionToken,
        encryptionKeySalt
      )
    }
    if (notes !== undefined) {
      updateData.notes = notes
        ? await encryptWithSession(notes, user.id, sessionToken, encryptionKeySalt)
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
    const body = await request.json().catch(() => ({}))
    const mfaCode = body.mfaCode

    if (!mfaCode) {
      return NextResponse.json(
        { error: 'MFA code required for password access' },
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

    // Verify MFA code
    const isValidCode = await verifyPasswordAccessCode(supabase, user.id, mfaCode)
    if (!isValidCode) {
      return NextResponse.json(
        { error: 'Invalid or expired MFA code' },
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

    // Delete password
    const { error: deleteError } = await supabase
      .from('passwords')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (deleteError) {
      return NextResponse.json(
        { error: 'Failed to delete password' },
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
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
