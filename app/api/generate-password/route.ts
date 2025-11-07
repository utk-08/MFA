import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { length = 16, includeUppercase = true, includeLowercase = true, includeNumbers = true, includeSymbols = true } =
      await request.json()

    if (length < 8 || length > 128) {
      return NextResponse.json(
        { error: 'Password length must be between 8 and 128 characters' },
        { status: 400 }
      )
    }

    let charset = ''
    if (includeLowercase) charset += 'abcdefghijklmnopqrstuvwxyz'
    if (includeUppercase) charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    if (includeNumbers) charset += '0123456789'
    if (includeSymbols) charset += '!@#$%^&*()_+-=[]{}|;:,.<>?'

    if (!charset) {
      return NextResponse.json(
        { error: 'At least one character type must be enabled' },
        { status: 400 }
      )
    }

    // Generate password
    const array = new Uint8Array(length)
    crypto.getRandomValues(array)
    const password = Array.from(array)
      .map((byte) => charset[byte % charset.length])
      .join('')

    // Calculate strength
    let strength = 0
    if (length >= 12) strength += 1
    if (length >= 16) strength += 1
    if (includeUppercase && includeLowercase) strength += 1
    if (includeNumbers) strength += 1
    if (includeSymbols) strength += 1

    let strengthLabel = 'Weak'
    if (strength >= 4) strengthLabel = 'Strong'
    else if (strength >= 3) strengthLabel = 'Medium'

    return NextResponse.json({
      password,
      strength: strengthLabel,
      length,
    })
  } catch (error) {
    console.error('Generate password error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

