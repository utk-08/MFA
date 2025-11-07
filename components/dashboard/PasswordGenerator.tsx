'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Card, CardContent } from '@/components/ui/card'
import { Copy, RefreshCw, Check } from 'lucide-react'

interface PasswordGeneratorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPasswordGenerated: (password: string) => void
}

export function PasswordGenerator({ open, onOpenChange, onPasswordGenerated }: PasswordGeneratorProps) {
  const [length, setLength] = useState(16)
  const [includeUppercase, setIncludeUppercase] = useState(true)
  const [includeLowercase, setIncludeLowercase] = useState(true)
  const [includeNumbers, setIncludeNumbers] = useState(true)
  const [includeSymbols, setIncludeSymbols] = useState(true)
  const [password, setPassword] = useState('')
  const [strength, setStrength] = useState('')
  const [copied, setCopied] = useState(false)

  const generatePassword = async () => {
    try {
      const response = await fetch('/api/generate-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          length,
          includeUppercase,
          includeLowercase,
          includeNumbers,
          includeSymbols,
        }),
      })

      const result = await response.json()

      if (response.ok) {
        setPassword(result.password)
        setStrength(result.strength)
      }
    } catch (error) {
      console.error('Failed to generate password:', error)
    }
  }

  const copyToClipboard = () => {
    if (password) {
      navigator.clipboard.writeText(password)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const getStrengthColor = () => {
    if (strength === 'Strong') return 'text-green-600'
    if (strength === 'Medium') return 'text-yellow-600'
    return 'text-red-600'
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Password Generator</DialogTitle>
          <DialogDescription>
            Generate a strong, secure password
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="length">Length: {length}</Label>
            <Input
              id="length"
              type="range"
              min="8"
              max="128"
              value={length}
              onChange={(e) => setLength(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div className="space-y-2">
            <Label>
              <input
                type="checkbox"
                checked={includeUppercase}
                onChange={(e) => setIncludeUppercase(e.target.checked)}
                className="mr-2"
              />
              Include Uppercase (A-Z)
            </Label>
            <Label>
              <input
                type="checkbox"
                checked={includeLowercase}
                onChange={(e) => setIncludeLowercase(e.target.checked)}
                className="mr-2"
              />
              Include Lowercase (a-z)
            </Label>
            <Label>
              <input
                type="checkbox"
                checked={includeNumbers}
                onChange={(e) => setIncludeNumbers(e.target.checked)}
                className="mr-2"
              />
              Include Numbers (0-9)
            </Label>
            <Label>
              <input
                type="checkbox"
                checked={includeSymbols}
                onChange={(e) => setIncludeSymbols(e.target.checked)}
                className="mr-2"
              />
              Include Symbols (!@#$%^&*)
            </Label>
          </div>

          {password && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1">
                    <p className="font-mono text-sm break-all">{password}</p>
                    {strength && (
                      <p className={`text-xs mt-1 ${getStrengthColor()}`}>
                        Strength: {strength}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={copyToClipboard}
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="flex gap-2">
            <Button onClick={generatePassword} className="flex-1">
              <RefreshCw className="h-4 w-4 mr-2" />
              Generate
            </Button>
            {password && (
              <Button
                variant="outline"
                onClick={() => {
                  onPasswordGenerated(password)
                  onOpenChange(false)
                }}
              >
                Use Password
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

