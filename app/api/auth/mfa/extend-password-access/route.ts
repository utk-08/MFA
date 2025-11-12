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

    // Generate new temporary access token (extend existing session)
    const accessToken = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now

    // Store access token in database
    const { error: tokenError } = await supabase
      .from('temporary_access_tokens')
      .insert({
        user_id: user.id,
        token: accessToken,
        expires_at: expiresAt.toISOString(),
        used: false
      })

    if (tokenError) {
      console.error('Failed to store access token:', tokenError)
      return NextResponse.json(
        { error: 'Failed to generate access token' },
        { status: 500 }
      )
    }

    // Mark the used code as consumed
    await supabase
      .from('password_access_codes')
      .update({ used: true })
      .eq('id', validCode.id)

    return NextResponse.json({
      success: true,
      verified: true,
      accessToken,
      expiresAt: expiresAt.toISOString(),
    })
  } catch (error) {
    console.error('Extend password access error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
