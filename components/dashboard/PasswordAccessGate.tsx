'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Shield, Mail, Loader2 } from 'lucide-react'

interface PasswordAccessGateProps {
  onVerified: (mfaCode: string) => void
  children?: React.ReactNode
}

export function PasswordAccessGate({ onVerified, children }: PasswordAccessGateProps) {
  const [code, setCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSendingCode, setIsSendingCode] = useState(false)
  const [error, setError] = useState('')
  const [codeSent, setCodeSent] = useState(false)

  // Auto-request code on mount
  useEffect(() => {
    requestCode()
  }, [])

  const requestCode = async () => {
    setIsSendingCode(true)
    setError('')
    setCodeSent(false)

    try {
      const response = await fetch('/api/auth/mfa/request-password-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Failed to send code')
        setIsSendingCode(false)
        return
      }

      setCodeSent(true)
      setIsSendingCode(false)

      // In development, show the code
      if (result.code) {
        console.log(`[DEV] Password access code: ${result.code}`)
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
      setIsSendingCode(false)
    }
  }

  const verifyCode = async () => {
    if (!code || code.length < 6) {
      setError('Please enter a valid 6-digit code')
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/auth/mfa/verify-password-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Invalid code')
        setIsLoading(false)
        return
      }

      // Code verified, pass it to parent
      onVerified(code)
    } catch (err) {
      setError('An error occurred. Please try again.')
      setIsLoading(false)
    }
  }

  // If verified, show children
  if (children && codeSent && code.length === 6) {
    // This will be handled by parent component
    return <>{children}</>
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6" />
            Password Access Required
          </CardTitle>
          <CardDescription>
            Enter the verification code sent to your email to access your passwords
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!codeSent && (
            <div className="flex items-center justify-center py-4">
              {isSendingCode ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending code...</span>
                </div>
              ) : (
                <Button onClick={requestCode} variant="outline">
                  <Mail className="h-4 w-4 mr-2" />
                  Request Access Code
                </Button>
              )}
            </div>
          )}

          {codeSent && (
            <>
              <div className="space-y-2">
                <Label htmlFor="code">Verification Code</Label>
                <Input
                  id="code"
                  type="text"
                  placeholder="000000"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  className="text-center text-2xl tracking-widest"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && code.length === 6) {
                      verifyCode()
                    }
                  }}
                />
                <p className="text-xs text-muted-foreground text-center">
                  Check your email for the 6-digit code
                </p>
              </div>

              {error && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button
                onClick={verifyCode}
                className="w-full"
                disabled={isLoading || code.length < 6}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Verify & Access Passwords'
                )}
              </Button>

              <div className="text-center">
                <button
                  onClick={requestCode}
                  disabled={isSendingCode}
                  className="text-sm text-primary hover:underline"
                >
                  {isSendingCode ? 'Sending...' : "Didn't receive a code? Resend"}
                </button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

