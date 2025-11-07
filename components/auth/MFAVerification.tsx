'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Shield } from 'lucide-react'

export function MFAVerification() {
  const [code, setCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSendingCode, setIsSendingCode] = useState(false)
  const [error, setError] = useState('')
  const [mfaMethod, setMfaMethod] = useState<string>('')
  const [mfaToken, setMfaToken] = useState<string>('')
  const [masterPassword, setMasterPassword] = useState<string>('')
  const router = useRouter()

  useEffect(() => {
    // Get MFA data from sessionStorage
    const token = sessionStorage.getItem('mfaToken')
    const method = sessionStorage.getItem('mfaMethod')
    const password = sessionStorage.getItem('masterPassword')

    if (!token || !method || !password) {
      router.push('/login')
      return
    }

    setMfaToken(token)
    setMfaMethod(method)
    setMasterPassword(password)

    // Auto-send code for email/SMS
    if (method === 'email' || method === 'sms' || method.includes('email') || method.includes('sms')) {
      sendCode()
    }
  }, [router])

  const sendCode = async () => {
    setIsSendingCode(true)
    setError('')

    try {
      const response = await fetch('/api/auth/mfa/send-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mfaToken,
          masterPassword,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Failed to send code')
        setIsSendingCode(false)
        return
      }

      setIsSendingCode(false)
      // In development, show the code
      if (result.code) {
        alert(`Development mode: Your MFA code is ${result.code}`)
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
      setIsSendingCode(false)
    }
  }

  const verifyCode = async () => {
    if (!code || code.length < 6) {
      setError('Please enter a valid code')
      return
    }

    setIsLoading(true)
    setError('')

    try {
      const response = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code,
          mfaToken,
          masterPassword,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Invalid code')
        setIsLoading(false)
        return
      }

      // MFA verified - now complete login by calling login again with verified token
      if (result.verified) {
        const email = sessionStorage.getItem('email')
        const password = sessionStorage.getItem('password') || ''
        
        // Re-authenticate with verified MFA token
        const loginResponse = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            password,
            masterPassword,
            mfaToken: mfaToken, // Include verified MFA token
          }),
        })

        const loginResult = await loginResponse.json()

        if (loginResponse.ok && loginResult.success) {
          // Store session data
          sessionStorage.setItem('session', JSON.stringify(loginResult.session))
          sessionStorage.setItem('encryptionKeySalt', loginResult.encryptionKeySalt)
          sessionStorage.setItem('masterPassword', masterPassword)
          sessionStorage.setItem('user', JSON.stringify(loginResult.user))
          sessionStorage.removeItem('mfaToken')
          sessionStorage.removeItem('mfaMethod')
          sessionStorage.removeItem('email')
          sessionStorage.removeItem('password')
          sessionStorage.removeItem('sessionToken')
          
          router.push('/dashboard')
        } else {
          // If login fails, redirect to login page
          setError(loginResult.error || 'Failed to complete login')
          setIsLoading(false)
        }
      } else {
        setError('Verification failed. Please try again.')
        setIsLoading(false)
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
      setIsLoading(false)
    }
  }

  const getMethodLabel = () => {
    if (mfaMethod === 'totp') return 'Authenticator App'
    if (mfaMethod === 'email') return 'Email'
    if (mfaMethod === 'sms') return 'SMS'
    if (mfaMethod === 'totp+email') return 'Authenticator App or Email'
    if (mfaMethod === 'totp+sms') return 'Authenticator App or SMS'
    return 'MFA'
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-2xl font-bold flex items-center gap-2">
          <Shield className="h-6 w-6" />
          Multi-Factor Authentication
        </CardTitle>
        <CardDescription>
          Enter the code from your {getMethodLabel()}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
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
          />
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
          {isLoading ? 'Verifying...' : 'Verify'}
        </Button>

        {(mfaMethod === 'email' || mfaMethod === 'sms' || mfaMethod.includes('email') || mfaMethod.includes('sms')) && (
          <div className="text-center">
            <button
              onClick={sendCode}
              disabled={isSendingCode}
              className="text-sm text-primary hover:underline"
            >
              {isSendingCode ? 'Sending...' : "Didn't receive a code? Resend"}
            </button>
          </div>
        )}

        <div className="text-center text-sm text-muted-foreground">
          <button
            onClick={() => {
              sessionStorage.clear()
              router.push('/login')
            }}
            className="text-primary hover:underline"
          >
            Back to login
          </button>
        </div>
      </CardContent>
    </Card>
  )
}

