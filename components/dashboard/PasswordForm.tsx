'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Eye, EyeOff, Key, Globe, User, FileText, Sparkles } from 'lucide-react'
import { PasswordGenerator } from './PasswordGenerator'

const passwordSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  websiteUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
  notes: z.string().optional(),
  category: z.string().optional(),
})

type PasswordFormData = z.infer<typeof passwordSchema>

interface PasswordFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  accessToken?: string
  initialData?: {
    id: string
    title: string
    username: string | null
    password: string | null
    websiteUrl?: string
    notes?: string | null
    category?: string
  }
}

export function PasswordForm({ open, onOpenChange, onSuccess, initialData, accessToken }: PasswordFormProps) {
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false)
  const isEditing = !!initialData

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: initialData ? {
      title: initialData.title || '',
      username: initialData.username || '',
      password: initialData.password || '',
      websiteUrl: initialData.websiteUrl || '',
      notes: initialData.notes || '',
      category: initialData.category || '',
    } : {
      title: '',
      username: '',
      password: '',
      websiteUrl: '',
      notes: '',
      category: '',
    },
  })

  useEffect(() => {
    if (initialData) {
      reset({
        title: initialData.title || '',
        username: initialData.username || '',
        password: initialData.password || '',
        websiteUrl: initialData.websiteUrl || '',
        notes: initialData.notes || '',
        category: initialData.category || '',
      })
    } else {
      reset({
        title: '',
        username: '',
        password: '',
        websiteUrl: '',
        notes: '',
        category: '',
      })
    }
  }, [initialData, reset, open])

  const onSubmit = async (data: PasswordFormData) => {
    setIsLoading(true)
    setError('')

    try {
      if (!accessToken) {
        setError('MFA verification required. Please request a new access code.')
        setIsLoading(false)
        return
      }

      const url = initialData
        ? `/api/passwords/${initialData.id}`
        : '/api/passwords'
      const method = initialData ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...data,
          accessToken,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'Failed to save password')
        setIsLoading(false)
        return
      }

      onSuccess()
      onOpenChange(false)
      reset()
    } catch (err) {
      setError('An error occurred. Please try again.')
      setIsLoading(false)
    }
  }

  const handlePasswordGenerated = (password: string) => {
    setValue('password', password)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Password' : 'Add New Password'}</DialogTitle>
          <DialogDescription>
            {isEditing ? 'Update your password details' : 'Save a new password securely'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="e.g., Gmail Account"
              {...register('title')}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username/Email *</Label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="username"
                  placeholder="username@example.com"
                  className="pl-10"
                  {...register('username')}
                />
              </div>
              {errors.username && (
                <p className="text-sm text-destructive">{errors.username.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password *</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsGeneratorOpen(true)}
                  className="h-8"
                >
                  <Sparkles className="h-4 w-4 mr-1" />
                  Generate
                </Button>
              </div>
              <div className="relative">
                <Key className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="pl-10 pr-20"
                  {...register('password')}
                />
                <div className="absolute right-3 top-3 flex gap-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              {errors.password && (
                <p className="text-sm text-destructive">{errors.password.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="websiteUrl">Website URL</Label>
            <div className="relative">
              <Globe className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="websiteUrl"
                type="url"
                placeholder="https://example.com"
                className="pl-10"
                {...register('websiteUrl')}
              />
            </div>
            {errors.websiteUrl && (
              <p className="text-sm text-destructive">{errors.websiteUrl.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Input
              id="category"
              placeholder="e.g., Work, Personal, Banking"
              {...register('category')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <div className="relative">
              <FileText className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Textarea
                id="notes"
                placeholder="Additional notes..."
                className="pl-10 min-h-[100px]"
                {...register('notes')}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Saving...' : isEditing ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
      <PasswordGenerator
        open={isGeneratorOpen}
        onOpenChange={setIsGeneratorOpen}
        onPasswordGenerated={handlePasswordGenerated}
      />
    </Dialog>
  )
}
