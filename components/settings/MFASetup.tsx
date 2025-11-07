'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { QRCodeSVG } from 'qrcode.react'
import { Shield, Check, X } from 'lucide-react'

interface MFASetupProps {
  userEmail: string
  mfaEnabled: boolean
  mfaMethod?: string
}

export function MFASetup({ userEmail, mfaEnabled, mfaMethod }: MFASetupProps) {
  const [selectedMethod, setSelectedMethod] = useState<string>('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [totpSecret, setTotpSecret] = useState('')
  const [totpURI, setTotpURI] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [step, setStep] = useState<'select' | 'setup' | 'verify'>('select')

  const handleMethodSelection = async (method: string) => {
    setSelectedMethod(method)
    setError('')
    setSuccess('')

    if (method === 'totp' || method.includes('totp')) {
      setIsLoading(true)
      try {
        const masterPassword = sessionStorage.getItem('masterPassword')
        if (!masterPassword) {
          setError('Session expired. Please log in again.')
          return
        }

        const response = await fetch('/api/auth/mfa/setup', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            method,
            masterPassword,
          }),
        })

        const result = await response.json()

        if (!response.ok) {
          setError(result.error || 'Failed to setup MFA')
          setIsLoading(false)
          return
        }

        setTotpSecret(result.totpSecret)
        setTotpURI(result.totpURI)
        setStep('setup')
      } catch (err) {
        setError('An error occurred. Please try again.')
      } finally {
        setIsLoading(false)
      }
    } else {
      setStep('setup')
    }
  }

  const handleSetup = async () => {
    if ((selectedMethod === 'sms' || selectedMethod.includes('sms')) && !phoneNumber) {
      setError('Phone number is required for SMS MFA')
      return
    }

    setIsLoading(true)
    setError('')
    setSuccess('')

    try {
      const masterPassword = sessionStorage.getItem('masterPassword')
      if (!masterPassword) {
        setError('Session expired. Please log in again.')
        return
      }

      const response = await fetch('/api/auth/mfa/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          method: selectedMethod,
          phoneNumber: phoneNumber || undefined,
          masterPassword,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Failed to setup MFA')
        setIsLoading(false)
        return
      }

      if (result.totpSecret) {
        setTotpSecret(result.totpSecret)
        setTotpURI(result.totpURI)
      }

      setStep('verify')
      setSuccess('MFA setup initiated. Please verify with a code.')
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
      const masterPassword = sessionStorage.getItem('masterPassword')
      if (!masterPassword) {
        setError('Session expired. Please log in again.')
        return
      }

      const response = await fetch('/api/auth/mfa/verify', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: verificationCode,
          masterPassword,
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
            MFA is currently enabled with {mfaMethod || 'unknown method'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-green-600">
            <Check className="h-5 w-5" />
            <span>Your account is protected with MFA</span>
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
          Add an extra layer of security to your account
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === 'select' && (
          <div className="space-y-2">
            <Label>Select MFA Method</Label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => handleMethodSelection('totp')}
                disabled={isLoading}
                className="h-auto py-4 flex flex-col items-start"
              >
                <span className="font-semibold">Authenticator App</span>
                <span className="text-xs text-muted-foreground">
                  Use apps like Google Authenticator
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={() => handleMethodSelection('email')}
                disabled={isLoading}
                className="h-auto py-4 flex flex-col items-start"
              >
                <span className="font-semibold">Email</span>
                <span className="text-xs text-muted-foreground">
                  Receive codes via email
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={() => handleMethodSelection('sms')}
                disabled={isLoading}
                className="h-auto py-4 flex flex-col items-start"
              >
                <span className="font-semibold">SMS</span>
                <span className="text-xs text-muted-foreground">
                  Receive codes via SMS
                </span>
              </Button>
              <Button
                variant="outline"
                onClick={() => handleMethodSelection('totp+email')}
                disabled={isLoading}
                className="h-auto py-4 flex flex-col items-start"
              >
                <span className="font-semibold">TOTP + Email</span>
                <span className="text-xs text-muted-foreground">
                  Use both methods
                </span>
              </Button>
            </div>
          </div>
        )}

        {step === 'setup' && (
          <div className="space-y-4">
            {(selectedMethod === 'totp' || selectedMethod.includes('totp')) && totpURI && (
              <div className="space-y-2">
                <Label>Scan QR Code</Label>
                <div className="flex flex-col items-center gap-4 p-4 bg-muted rounded-lg">
                  <QRCodeSVG value={totpURI} size={200} />
                  <div className="text-center space-y-1">
                    <p className="text-sm font-medium">
                      Scan this QR code with your authenticator app
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Or enter this secret manually: {totpSecret}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {(selectedMethod === 'sms' || selectedMethod.includes('sms')) && (
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  type="tel"
                  placeholder="+1234567890"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('select')}>
                Back
              </Button>
              <Button onClick={handleSetup} disabled={isLoading}>
                {isLoading ? 'Setting up...' : 'Continue'}
              </Button>
            </div>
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
                Enter the code from your {selectedMethod.includes('totp') ? 'authenticator app' : selectedMethod === 'email' ? 'email' : 'SMS'}
              </p>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('setup')}>
                Back
              </Button>
              <Button onClick={handleVerify} disabled={isLoading || verificationCode.length < 6}>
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

