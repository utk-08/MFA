import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { encryptWithPassword, decryptWithPassword } from '@/lib/encryption'

// GET - Fetch a single password
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const masterPassword = searchParams.get('masterPassword')

    if (!masterPassword) {
      return NextResponse.json(
        { error: 'Master password required' },
        { status: 400 }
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

    // Decrypt encryption key salt
    const encryptionKeySalt = await decryptWithPassword(
      userData.encryption_key_salt,
      masterPassword,
      userData.encryption_key_salt
    )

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

    // Decrypt password data
    const decryptedUsername = await decryptWithPassword(
      password.username,
      masterPassword,
      encryptionKeySalt
    )
    const decryptedPassword = await decryptWithPassword(
      password.password,
      masterPassword,
      encryptionKeySalt
    )
    const decryptedNotes = password.notes
      ? await decryptWithPassword(password.notes, masterPassword, encryptionKeySalt)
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
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    const { title, username, password, websiteUrl, notes, category, masterPassword } =
      await request.json()

    if (!masterPassword) {
      return NextResponse.json(
        { error: 'Master password required' },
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

    // Decrypt encryption key salt
    const encryptionKeySalt = await decryptWithPassword(
      userData.encryption_key_salt,
      masterPassword,
      userData.encryption_key_salt
    )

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

    // Encrypt sensitive data if provided
    if (username !== undefined) {
      updateData.username = await encryptWithPassword(
        username,
        masterPassword,
        encryptionKeySalt
      )
    }
    if (password !== undefined) {
      updateData.password = await encryptWithPassword(
        password,
        masterPassword,
        encryptionKeySalt
      )
    }
    if (notes !== undefined) {
      updateData.notes = notes
        ? await encryptWithPassword(notes, masterPassword, encryptionKeySalt)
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
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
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

