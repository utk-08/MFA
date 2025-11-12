'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Eye, EyeOff, Copy, Edit, Trash2, Globe, Check, ExternalLink, Calendar } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface PasswordCardProps {
  password: {
    id: string
    title: string
    username: string | null
    password: string | null
    websiteUrl?: string
    notes?: string | null
    category?: string
    createdAt?: string
    updatedAt?: string
    decryptionError?: boolean
    needsReencryption?: boolean
  }
  onEdit: (password: any) => void
  onDelete: (id: string) => void
}

// Calculate password strength
function getPasswordStrength(password: string | null): { strength: 'weak' | 'medium' | 'strong' | 'very-strong', score: number } {
  if (!password) {
    return { strength: 'weak', score: 0 }
  }
  
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^a-zA-Z\d]/.test(password)) score++
  if (password.length >= 16) score++

  if (score <= 2) return { strength: 'weak', score }
  if (score <= 3) return { strength: 'medium', score }
  if (score <= 4) return { strength: 'strong', score }
  return { strength: 'very-strong', score }
}

export function PasswordCard({ password, onEdit, onDelete }: PasswordCardProps) {
  const [showPassword, setShowPassword] = useState(false)
  const [copiedField, setCopiedField] = useState<'username' | 'password' | null>(null)
  const passwordStrength = getPasswordStrength(password.password)
  const hasDecryptionError = password.decryptionError || !password.password || !password.username

  const copyToClipboard = async (text: string, field: 'username' | 'password') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const getStrengthColor = () => {
    switch (passwordStrength.strength) {
      case 'weak': return 'bg-red-500'
      case 'medium': return 'bg-yellow-500'
      case 'strong': return 'bg-blue-500'
      case 'very-strong': return 'bg-green-500'
    }
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return null
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  return (
    <Card className={`hover:shadow-lg transition-all duration-200 border-l-4 ${
      hasDecryptionError 
        ? 'border-l-destructive/50 hover:border-l-destructive' 
        : 'border-l-primary/20 hover:border-l-primary'
    }`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg font-semibold truncate">{password.title}</CardTitle>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {hasDecryptionError && (
                <Badge variant="destructive" className="text-xs">
                  Decryption Error
                </Badge>
              )}
              {password.category && (
                <Badge variant="secondary" className="text-xs">
                  {password.category}
                </Badge>
              )}
              {password.updatedAt && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  Updated {formatDate(password.updatedAt)}
                </span>
              )}
            </div>
          </div>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onEdit(password)}
              className="h-8 w-8"
              title="Edit password"
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(password.id)}
              className="h-8 w-8 text-destructive hover:text-destructive"
              title="Delete password"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Username Field */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Username / Email
          </label>
          {hasDecryptionError ? (
            <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-md border border-destructive/20">
              <p className="text-sm text-destructive flex-1">
                Unable to decrypt. Please delete and recreate this password.
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-md">
              <p className="font-mono text-sm flex-1 truncate">{password.username || ''}</p>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={() => password.username && copyToClipboard(password.username, 'username')}
                title="Copy username"
                disabled={!password.username}
              >
                {copiedField === 'username' ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Password Field */}
        {!hasDecryptionError && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Password
              </label>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={`h-1 w-3 rounded-full ${
                        i <= passwordStrength.score
                          ? getStrengthColor()
                          : 'bg-muted'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-muted-foreground capitalize">
                  {passwordStrength.strength}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-md">
              <p className="font-mono text-sm flex-1 truncate">
                {showPassword ? (password.password || '') : '••••••••••••'}
              </p>
              <div className="flex gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  disabled={!password.password}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => password.password && copyToClipboard(password.password, 'password')}
                  title="Copy password"
                  disabled={!password.password}
                >
                  {copiedField === 'password' ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Website URL */}
        {password.websiteUrl && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Website
            </label>
            <a
              href={password.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 p-2 bg-muted/50 rounded-md hover:bg-muted transition-colors group"
            >
              <Globe className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
              <span className="text-sm text-primary group-hover:underline truncate flex-1">
                {password.websiteUrl.replace(/^https?:\/\//, '')}
              </span>
              <ExternalLink className="h-3 w-3 text-muted-foreground group-hover:text-primary shrink-0" />
            </a>
          </div>
        )}

        {/* Notes */}
        {password.notes && !hasDecryptionError && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Notes
            </label>
            <div className="p-2 bg-muted/50 rounded-md">
              <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                {password.notes}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
