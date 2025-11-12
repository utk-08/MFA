import { createClient } from '@/lib/supabase/client'

export interface AccessTokenInfo {
  token: string
  expiresAt: string
  isValid: boolean
  timeRemaining: number // in seconds
}

class TokenManager {
  private static instance: TokenManager
  private currentToken: string | null = null
  private expiryTime: number = 0
  private refreshInProgress: boolean = false

  private constructor() {}

  public static getInstance(): TokenManager {
    if (!TokenManager.instance) {
      TokenManager.instance = new TokenManager()
    }
    return TokenManager.instance
  }

  public setToken(token: string, expiresAt: string): void {
    this.currentToken = token
    this.expiryTime = new Date(expiresAt).getTime()
  }

  public getToken(): string | null {
    return this.currentToken
  }

  public isTokenExpiringSoon(bufferMinutes: number = 5): boolean {
    if (!this.currentToken || !this.expiryTime) return true
    
    const now = Date.now()
    const bufferTime = bufferMinutes * 60 * 1000 // Convert to milliseconds
    return (this.expiryTime - now) < bufferTime
  }

  public isTokenValid(): boolean {
    if (!this.currentToken || !this.expiryTime) return false
    return Date.now() < this.expiryTime
  }

  public async refreshToken(): Promise<string | null> {
    if (this.refreshInProgress) {
      // Wait for existing refresh to complete
      return new Promise((resolve) => {
        const checkInterval = setInterval(() => {
          if (!this.refreshInProgress) {
            clearInterval(checkInterval)
            resolve(this.currentToken)
          }
        }, 100)
      })
    }

    this.refreshInProgress = true

    try {
      // Request a new access token through the MFA flow
      const response = await fetch('/api/auth/mfa/request-password-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error('Failed to request new access token')
      }

      // Since we already verified MFA, we need to get a new token with a different approach
      // For now, we'll show an MFA gate to the user
      throw new Error('MFA_REFRESH_REQUIRED')

    } catch (error) {
      console.error('Failed to refresh token:', error)
      return null
    } finally {
      this.refreshInProgress = false
    }
  }

  public clearToken(): void {
    this.currentToken = null
    this.expiryTime = 0
    sessionStorage.removeItem('passwordAccessToken')
    sessionStorage.removeItem('passwordAccessTokenExpiry')
  }

  public getTokenInfo(): AccessTokenInfo | null {
    if (!this.currentToken || !this.expiryTime) return null

    const now = Date.now()
    const timeRemaining = Math.max(0, Math.floor((this.expiryTime - now) / 1000))

    return {
      token: this.currentToken,
      expiresAt: new Date(this.expiryTime).toISOString(),
      isValid: now < this.expiryTime,
      timeRemaining,
    }
  }
}

export const tokenManager = TokenManager.getInstance()
