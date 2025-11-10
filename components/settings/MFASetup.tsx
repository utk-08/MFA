'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Shield, Check, X, Mail } from 'lucide-react'

interface MFASetupProps {
  userEmail: string
  mfaEnabled: boolean
  mfaMethod?: string
}

export function MFASetup({ userEmail, mfaEnabled, mfaMethod }: MFASetupProps) {
  const [verificationCode, setVerificationCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [step, setStep] = useState<'setup' | 'verify'>('setup')

  const handleSetup = async () => {
    setIsLoading(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/auth/mfa/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Failed to setup MFA')
        setIsLoading(false)
        return
      }

      setStep('verify')
      setSuccess('Verification code sent to your email. Please check and enter the code below.')
      
      // In development, show the code
      if (result.code) {
        console.log(`[DEV] MFA Setup Code: ${result.code}`)
      }
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify = async () => {
    if (!verificationCode || verificationCode.length < 6) {
      setError('Please enter a valid verification code')
      return
    }

    setIsLoading(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch('/api/auth/mfa/verify', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: verificationCode,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Invalid verification code')
        setIsLoading(false)
        return
      }

      setSuccess('MFA enabled successfully!')
      setTimeout(() => {
        window.location.reload()
      }, 2000)
    } catch (err) {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (mfaEnabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-green-600" />
            Multi-Factor Authentication
          </CardTitle>
          <CardDescription>
            MFA is currently enabled with email verification
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-green-600">
            <Check className="h-5 w-5" />
            <span>Your account is protected with email MFA</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Enable Multi-Factor Authentication
        </CardTitle>
        <CardDescription>
          Add an extra layer of security to your account with email verification
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === 'setup' && (
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-3 mb-2">
                <Mail className="h-5 w-5 text-primary" />
                <span className="font-semibold">Email Verification</span>
              </div>
              <p className="text-sm text-muted-foreground">
                You will receive a 6-digit verification code via email each time you need to access your passwords.
              </p>
            </div>

            <Button onClick={handleSetup} disabled={isLoading} className="w-full">
              {isLoading ? 'Setting up...' : 'Enable Email MFA'}
            </Button>
          </div>
        )}

        {step === 'verify' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="verificationCode">Verification Code</Label>
              <Input
                id="verificationCode"
                type="text"
                placeholder="000000"
                maxLength={6}
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                className="text-center text-2xl tracking-widest"
              />
              <p className="text-xs text-muted-foreground">
                Enter the 6-digit code sent to {userEmail}
              </p>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('setup')}>
                Back
              </Button>
              <Button onClick={handleVerify} disabled={isLoading || verificationCode.length < 6} className="flex-1">
                {isLoading ? 'Verifying...' : 'Verify & Enable'}
              </Button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
            <X className="h-4 w-4" />
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-md bg-green-500/10 p-3 text-sm text-green-600 flex items-center gap-2">
            <Check className="h-4 w-4" />
            {success}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
