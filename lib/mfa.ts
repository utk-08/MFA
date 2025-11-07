/**
 * MFA utilities for TOTP, Email, and SMS verification
 */

import { authenticator } from 'otplib'

// Configure TOTP
authenticator.options = {
  step: 30,
  window: 1,
}

/**
 * Generate TOTP secret for a user
 */
export function generateTOTPSecret(): string {
  return authenticator.generateSecret()
}

/**
 * Generate TOTP token from secret
 */
export function generateTOTPToken(secret: string): string {
  return authenticator.generate(secret)
}

/**
 * Verify TOTP token
 */
export function verifyTOTPToken(token: string, secret: string): boolean {
  try {
    return authenticator.verify({ token, secret })
  } catch {
    return false
  }
}

/**
 * Generate TOTP URI for QR code
 */
export function generateTOTPURI(
  secret: string,
  email: string,
  issuer: string = 'Password Manager'
): string {
  return authenticator.keyuri(email, issuer, secret)
}

/**
 * Generate a random 6-digit code for Email/SMS
 */
export function generateMFACode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

/**
 * Hash MFA code for storage
 */
export async function hashMFACode(code: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(code)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

/**
 * Verify MFA code against hash
 */
export async function verifyMFACode(
  code: string,
  hash: string
): Promise<boolean> {
  const codeHash = await hashMFACode(code)
  return codeHash === hash
}

/**
 * Generate session token
 */
export function generateSessionToken(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Check if MFA code is expired
 */
export function isCodeExpired(expiresAt: Date | string): boolean {
  const expires = typeof expiresAt === 'string' ? new Date(expiresAt) : expiresAt
  return new Date() > expires
}

