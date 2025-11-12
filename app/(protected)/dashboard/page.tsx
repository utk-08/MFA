'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { PasswordList } from '@/components/dashboard/PasswordList'
import { PasswordForm } from '@/components/dashboard/PasswordForm'
import { PasswordGenerator } from '@/components/dashboard/PasswordGenerator'
import { PasswordAccessGate } from '@/components/dashboard/PasswordAccessGate'
import { Plus, LogOut, Settings, Key, Shield, Lock } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

interface Password {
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

export default function DashboardPage() {
  const [passwords, setPasswords] = useState<Password[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false)
  const [editingPassword, setEditingPassword] = useState<Password | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isMfaVerified, setIsMfaVerified] = useState(false)
  const router = useRouter()

  useEffect(() => {
    // Check if user is logged in and restore session to cookies if needed
    const restoreSession = async () => {
      const sessionStr = sessionStorage.getItem('session')
      
      if (!sessionStr) {
        router.push('/login')
        return
      }

      try {
        // Restore session to cookies using browser client
        const session = JSON.parse(sessionStr)
        if (session?.access_token && session?.refresh_token) {
          const { createClient } = await import('@/lib/supabase/client')
          const supabase = createClient()
          await supabase.auth.setSession({
            access_token: session.access_token,
            refresh_token: session.refresh_token,
          })
        }
      } catch (error) {
        console.error('Failed to restore session:', error)
        // Continue anyway - session might already be in cookies
      }

      // Don't auto-fetch passwords - wait for MFA verification
      setIsLoading(false)
    }

    restoreSession()
  }, [router])

  const handleMfaVerified = async (token: string) => {
    setAccessToken(token)
    setIsMfaVerified(true)
    await fetchPasswords(token)
  }

  const fetchPasswords = async (token: string) => {
    try {
      setIsLoading(true)

      // Use GET with access token in header for password access
      const response = await fetch('/api/passwords', {
        method: 'GET',
        headers: {
          'x-access-token': token,
        },
      })

      if (!response.ok) {
        if (response.status === 401) {
          setIsMfaVerified(false)
          setAccessToken(null)
          sessionStorage.removeItem('passwordAccessToken')
          return
        }
        throw new Error('Failed to fetch passwords')
      }

      const result = await response.json()
      setPasswords(result.passwords || [])
    } catch (error) {
      console.error('Failed to fetch passwords:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleAddPassword = () => {
    if (!accessToken) {
      setIsMfaVerified(false)
      return
    }
    setEditingPassword(null)
    setIsFormOpen(true)
  }

  const handleEditPassword = (password: Password) => {
    if (!accessToken) {
      setIsMfaVerified(false)
      return
    }
    // Don't allow editing passwords that can't be decrypted
    if (password.decryptionError || !password.username || !password.password) {
      alert('This password cannot be edited because it could not be decrypted. Please delete and recreate it.')
      return
    }
    setEditingPassword(password)
    setIsFormOpen(true)
  }

  const handleDeletePassword = async (id: string) => {
    if (!accessToken) {
      setIsMfaVerified(false)
      return
    }

    if (!confirm('Are you sure you want to delete this password?')) {
      return
    }

    try {
      const response = await fetch(`/api/passwords/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          accessToken: accessToken,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        const errorMessage = result.error || 'Failed to delete password'
        throw new Error(errorMessage)
      }

      // Successfully deleted - remove from local state
      setPasswords(passwords.filter((p) => p.id !== id))
    } catch (error) {
      console.error('Failed to delete password:', error)
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete password. Please try again.'
      alert(errorMessage)
    }
  }

  const handleFormSuccess = async () => {
    if (accessToken) {
      await fetchPasswords(accessToken)
    }
    setIsFormOpen(false)
    setEditingPassword(null)
  }

  const handleLogout = () => {
    sessionStorage.clear()
    router.push('/login')
  }

  // Show MFA gate if not verified
  if (!isMfaVerified) {
    return <PasswordAccessGate onVerified={handleMfaVerified} />
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="text-center">
          <Key className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading your passwords...</p>
        </div>
      </div>
    )
  }

  // Calculate statistics
  const stats = {
    total: passwords.length,
    categories: new Set(passwords.map(p => p.category).filter(Boolean)).size,
    recent: passwords.filter(p => {
      if (!p.updatedAt) return false
      const updated = new Date(p.updatedAt)
      const weekAgo = new Date()
      weekAgo.setDate(weekAgo.getDate() - 7)
      return updated > weekAgo
    }).length,
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Navigation Bar */}
      <nav className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <Lock className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  Password Manager
                </h1>
                <p className="text-xs text-muted-foreground">Secure & Protected</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                <Shield className="h-4 w-4 text-green-600 dark:text-green-400" />
                <span className="text-xs font-medium text-green-700 dark:text-green-300">
                  MFA Protected
                </span>
              </div>
              <Button
                variant="ghost"
                onClick={() => router.push('/settings')}
                className="hidden sm:flex"
              >
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
              <Button variant="ghost" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Statistics Cards */}
        {passwords.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            <Card className="border-l-4 border-l-blue-500">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Total Passwords</p>
                    <p className="text-2xl font-bold">{stats.total}</p>
                  </div>
                  <Key className="h-8 w-8 text-blue-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-indigo-500">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Categories</p>
                    <p className="text-2xl font-bold">{stats.categories}</p>
                  </div>
                  <Settings className="h-8 w-8 text-indigo-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-purple-500">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Updated This Week</p>
                    <p className="text-2xl font-bold">{stats.recent}</p>
                  </div>
                  <Shield className="h-8 w-8 text-purple-500 opacity-50" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Header Section */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-3xl font-bold mb-2">My Passwords</h2>
            <p className="text-muted-foreground">
              {passwords.length === 0
                ? 'Start securing your digital life'
                : `Manage ${passwords.length} saved password${passwords.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={() => setIsGeneratorOpen(true)}
              className="flex-1 sm:flex-initial"
            >
              Generate Password
            </Button>
            <Button
              onClick={handleAddPassword}
              className="flex-1 sm:flex-initial bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Password
            </Button>
          </div>
        </div>

        {/* Password List */}
        <PasswordList
          passwords={passwords}
          onEdit={handleEditPassword}
          onDelete={handleDeletePassword}
        />
      </main>

      {/* Modals */}
      <PasswordForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        onSuccess={handleFormSuccess}
        initialData={editingPassword || undefined}
        accessToken={accessToken || undefined}
      />

      <PasswordGenerator
        open={isGeneratorOpen}
        onOpenChange={setIsGeneratorOpen}
        onPasswordGenerated={(password) => {
          setIsGeneratorOpen(false)
        }}
      />
    </div>
  )
}
