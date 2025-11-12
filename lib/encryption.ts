/**
 * Encryption utilities for password manager
 * Uses Web Crypto API for client-side encryption
 * Session-based encryption (no master password)
 */

// Generate a random salt
export async function generateSalt(): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(salt)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// Derive encryption key from session (user_id + session_token + salt)
export async function deriveKeyFromSession(
  userId: string,
  sessionToken: string,
  salt: string
): Promise<CryptoKey> {
  const saltBuffer = Uint8Array.from(
    salt.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
  )

  // Combine user_id, session_token, and salt
  const combined = `${userId}:${sessionToken}:${salt}`
  const combinedBuffer = new TextEncoder().encode(combined)

  // Import combined data as key material
  const materialKey = await crypto.subtle.importKey(
    'raw',
    combinedBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  // Derive key using PBKDF2
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    materialKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )

  return key
}

// Encrypt data using AES-GCM
export async function encrypt(
  data: string,
  key: CryptoKey
): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const dataBuffer = new TextEncoder().encode(data)

  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    dataBuffer
  )

  // Combine IV and encrypted data
  const combined = new Uint8Array(iv.length + encrypted.byteLength)
  combined.set(iv, 0)
  combined.set(new Uint8Array(encrypted), iv.length)

  // Convert to base64 for storage
  return btoa(String.fromCharCode(...combined))
}

// Decrypt data using AES-GCM
export async function decrypt(
  encryptedData: string,
  key: CryptoKey
): Promise<string> {
  // Convert from base64
  const combined = Uint8Array.from(
    atob(encryptedData),
    (c) => c.charCodeAt(0)
  )

  // Extract IV and encrypted data
  const iv = combined.slice(0, 12)
  const encrypted = combined.slice(12)

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    encrypted
  )

  return new TextDecoder().decode(decrypted)
}

// Encrypt data with session (convenience function)
export async function encryptWithSession(
  data: string,
  userId: string,
  sessionToken: string,
  salt: string
): Promise<string> {
  const key = await deriveKeyFromSession(userId, sessionToken, salt)
  return encrypt(data, key)
}

// Decrypt data with session (convenience function)
export async function decryptWithSession(
  encryptedData: string,
  userId: string,
  sessionToken: string,
  salt: string
): Promise<string> {
  const key = await deriveKeyFromSession(userId, sessionToken, salt)
  return decrypt(encryptedData, key)
}

// Derive stable encryption key from user (user_id + salt only, no session token)
// This allows passwords to be decrypted across different sessions
export async function deriveStableKey(
  userId: string,
  salt: string
): Promise<CryptoKey> {
  const saltBuffer = Uint8Array.from(
    salt.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
  )

  // Combine user_id and salt (no session token for stability)
  const combined = `${userId}:${salt}`
  const combinedBuffer = new TextEncoder().encode(combined)

  // Import combined data as key material
  const materialKey = await crypto.subtle.importKey(
    'raw',
    combinedBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  )

  // Derive key using PBKDF2
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    materialKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )

  return key
}

// Encrypt data with stable key (convenience function)
export async function encryptWithStableKey(
  data: string,
  userId: string,
  salt: string
): Promise<string> {
  const key = await deriveStableKey(userId, salt)
  return encrypt(data, key)
}

// Decrypt data with stable key (convenience function)
export async function decryptWithStableKey(
  encryptedData: string,
  userId: string,
  salt: string
): Promise<string> {
  const key = await deriveStableKey(userId, salt)
  return decrypt(encryptedData, key)
}