import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { encryptWithPassword, decryptWithPassword } from '@/lib/encryption'

// GET - Fetch all passwords for the user
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Get master password and encryption salt from request (in production, use secure session storage)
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

    // Decrypt passwords
    const decryptedPasswords = await Promise.all(
      (passwords || []).map(async (password) => {
        try {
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
            ? await decryptWithPassword(
                password.notes,
                masterPassword,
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

// POST - Create a new password
export async function POST(request: NextRequest) {
  try {
    const { title, username, password, websiteUrl, notes, category, masterPassword } =
      await request.json()

    if (!title || !username || !password || !masterPassword) {
      return NextResponse.json(
        { error: 'Title, username, password, and master password are required' },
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

    // Encrypt password data
    const encryptedUsername = await encryptWithPassword(
      username,
      masterPassword,
      encryptionKeySalt
    )
    const encryptedPassword = await encryptWithPassword(
      password,
      masterPassword,
      encryptionKeySalt
    )
    const encryptedNotes = notes
      ? await encryptWithPassword(notes, masterPassword, encryptionKeySalt)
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

