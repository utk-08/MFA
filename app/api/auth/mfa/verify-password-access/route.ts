import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { verifyMFACode, isCodeExpired } from '@/lib/mfa'

export async function POST(request: NextRequest) {
  try {
    const { code } = await request.json()

    if (!code) {
      return NextResponse.json(
        { error: 'Code is required' },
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

    // Find the code in database
    const { data: accessCodes, error: fetchError } = await supabase
      .from('password_access_codes')
      .select('*')
      .eq('user_id', user.id)
      .eq('used', false)
      .order('created_at', { ascending: false })
      .limit(10)

    if (fetchError) {
      return NextResponse.json(
        { error: 'Failed to verify code' },
        { status: 500 }
      )
    }

    // Find matching code
    let validCode = null
    for (const accessCode of accessCodes || []) {
      // Check if expired
      if (isCodeExpired(accessCode.expires_at)) {
        continue
      }

      // Verify code hash
      const isValid = await verifyMFACode(code, accessCode.code_hash)
      if (isValid) {
        validCode = accessCode
        break
      }
    }

    if (!validCode) {
      return NextResponse.json(
        { error: 'Invalid or expired code' },
        { status: 401 }
      )
    }

    // Mark code as used
    await supabase
      .from('password_access_codes')
      .update({ used: true })
      .eq('id', validCode.id)

    // Generate temporary access token (valid for this request only)
    // In a real implementation, you might want to create a short-lived session
    const accessToken = crypto.randomUUID()

    // Store access token temporarily (you could use Redis or similar)
    // For now, we'll return it and the frontend will use it immediately

    return NextResponse.json({
      success: true,
      verified: true,
      accessToken, // Frontend will use this for password operations
    })
  } catch (error) {
    console.error('Verify password access error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

