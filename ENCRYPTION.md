# Encryption Implementation Details

## AES-256 Encryption

This password manager uses **AES-256-GCM** encryption, which is a strong, industry-standard encryption algorithm.

### Implementation Details

1. **Key Derivation**: PBKDF2 with SHA-256
   - Algorithm: PBKDF2
   - Hash function: SHA-256
   - Iterations: 100,000
   - Salt: 16-byte random salt (unique per user)
   - Key length: 256 bits (32 bytes)

2. **Encryption Algorithm**: AES-GCM
   - Mode: Galois/Counter Mode (GCM)
   - Key size: 256 bits
   - IV size: 12 bytes (96 bits)
   - Authentication tag: Included in GCM mode

### Code Location

The encryption implementation is in `/lib/encryption.ts`:

```typescript
// Key derivation (line 15-48)
export async function deriveKey(
  masterPassword: string,
  salt: string
): Promise<CryptoKey> {
  // Uses PBKDF2 with 100,000 iterations
  // Derives a 256-bit AES key
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,  // High iteration count for security
      hash: 'SHA-256',
    },
    passwordKey,
    { name: 'AES-GCM', length: 256 },  // AES-256
    false,
    ['encrypt', 'decrypt']
  )
  return key
}
```

### Security Features

- ✅ **AES-256**: 256-bit key length (strongest AES variant)
- ✅ **GCM Mode**: Provides authenticated encryption (prevents tampering)
- ✅ **Random IV**: Each encryption uses a unique initialization vector
- ✅ **PBKDF2**: Key derivation with 100,000 iterations (resistant to brute force)
- ✅ **Client-Side Encryption**: Data is encrypted before being sent to the server
- ✅ **Unique Salt**: Each user has a unique salt for key derivation

### What Gets Encrypted

- Passwords (stored passwords)
- Usernames
- Notes
- TOTP secrets (if using TOTP MFA)

### What Doesn't Get Encrypted

- User email (needed for authentication)
- Password titles (needed for search/filtering)
- Categories (needed for organization)
- Website URLs (optional, not encrypted for convenience)

### Security Best Practices

1. **Master Password**: Never stored, only hashed using SHA-256
2. **Encryption Key**: Derived from master password + salt, never stored
3. **Salt**: Unique per user, stored in database
4. **IV**: Generated randomly for each encryption operation
5. **Authentication Tag**: Included automatically by GCM mode

### Verification

To verify AES-256 is being used, check:
- Line 43 in `/lib/encryption.ts`: `{ name: 'AES-GCM', length: 256 }`
- This confirms 256-bit (32-byte) keys are being used

### Compliance

AES-256-GCM is:
- ✅ Approved by NIST (National Institute of Standards and Technology)
- ✅ Used by governments and enterprises worldwide
- ✅ Recommended for sensitive data protection
- ✅ FIPS 140-2 compliant (when used with certified implementations)

