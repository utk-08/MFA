/**
 * Encryption utilities for password manager
 * Uses Web Crypto API for client-side encryption
 */

// Generate a random salt
export async function generateSalt(): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(salt)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// Derive encryption key from master password using PBKDF2
export async function deriveKey(
  masterPassword: string,
  salt: string
): Promise<CryptoKey> {
  const saltBuffer = Uint8Array.from(
    salt.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
  )

  const passwordBuffer = new TextEncoder().encode(masterPassword)

  // Import password as key
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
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
    passwordKey,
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

// Hash password using SHA-256 (for master password storage)
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
  return hashHex
}

// Verify password against hash
export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  const passwordHash = await hashPassword(password)
  return passwordHash === hash
}

// Encrypt data with master password (convenience function)
export async function encryptWithPassword(
  data: string,
  masterPassword: string,
  salt: string
): Promise<string> {
  const key = await deriveKey(masterPassword, salt)
  return encrypt(data, key)
}

// Decrypt data with master password (convenience function)
export async function decryptWithPassword(
  encryptedData: string,
  masterPassword: string,
  salt: string
): Promise<string> {
  const key = await deriveKey(masterPassword, salt)
  return decrypt(encryptedData, key)
}

