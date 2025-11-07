import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateTOTPSecret, generateTOTPURI } from '@/lib/mfa'
import { encryptWithPassword, decryptWithPassword } from '@/lib/encryption'

export async function POST(request: NextRequest) {
  try {
    const { method, phoneNumber, masterPassword } = await request.json()

    if (!method || !['totp', 'email', 'sms', 'totp+email', 'totp+sms'].includes(method)) {
      return NextResponse.json(
        { error: 'Invalid MFA method' },
        { status: 400 }
      )
    }

    if ((method === 'sms' || method.includes('sms')) && !phoneNumber) {
      return NextResponse.json(
        { error: 'Phone number is required for SMS MFA' },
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

    // Get user record
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      )
    }

    // Get encryption key salt
    const encryptionKeySalt = userData.encryption_key_salt

    let totpSecret = null
    let totpURI = null
    let encryptedTotpSecret = null
    let encryptedPhoneNumber = null

    // Generate TOTP secret if needed
    if (method === 'totp' || method.includes('totp')) {
      totpSecret = generateTOTPSecret()
      totpURI = generateTOTPURI(totpSecret, userData.email)
      
      // Encrypt TOTP secret
      encryptedTotpSecret = await encryptWithPassword(
        totpSecret,
        masterPassword,
        encryptionKeySalt
      )
    }

    // Encrypt phone number if needed
    if (method === 'sms' || method.includes('sms')) {
      encryptedPhoneNumber = await encryptWithPassword(
        phoneNumber,
        masterPassword,
        encryptionKeySalt
      )
    }

    // Update user record (but don't enable MFA yet - user needs to verify first)
    const updateData: any = {
      mfa_method: method,
    }

    if (encryptedTotpSecret) {
      updateData.totp_secret = encryptedTotpSecret
    }

    if (encryptedPhoneNumber) {
      updateData.phone_number = encryptedPhoneNumber
    }

    const { error: updateError } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', user.id)

    if (updateError) {
      return NextResponse.json(
        { error: 'Failed to setup MFA' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      totpSecret: totpSecret, // Return for QR code generation (only on setup)
      totpURI,
      method,
    })
  } catch (error) {
    console.error('MFA setup error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

