'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { PasswordList } from '@/components/dashboard/PasswordList'
import { PasswordForm } from '@/components/dashboard/PasswordForm'
import { PasswordGenerator } from '@/components/dashboard/PasswordGenerator'
import { Plus, LogOut, Settings, Key } from 'lucide-react'


interface Password {
  id: string
  title: string
  username: string
  password: string
  websiteUrl?: string
  notes?: string
  category?: string
  createdAt: string
  updatedAt: string
}

export default function DashboardPage() {
  const [passwords, setPasswords] = useState<Password[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false)
  const [editingPassword, setEditingPassword] = useState<Password | null>(null)
  const router = useRouter()

  useEffect(() => {
    // Check if user is logged in
    const session = sessionStorage.getItem('session')
    const masterPassword = sessionStorage.getItem('masterPassword')

    if (!session || !masterPassword) {
      router.push('/login')
      return
    }

    fetchPasswords()
  }, [router])

  const fetchPasswords = async () => {
    try {
      const masterPassword = sessionStorage.getItem('masterPassword')
      if (!masterPassword) {
        router.push('/login')
        return
      }

      const response = await fetch(
        `/api/passwords?masterPassword=${encodeURIComponent(masterPassword)}`
      )

      if (!response.ok) {
        if (response.status === 401) {
          router.push('/login')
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
    setEditingPassword(null)
    setIsFormOpen(true)
  }

  const handleEditPassword = (password: Password) => {
    setEditingPassword(password)
    setIsFormOpen(true)
  }

  const handleDeletePassword = async (id: string) => {
    if (!confirm('Are you sure you want to delete this password?')) {
      return
    }

    try {
      const response = await fetch(`/api/passwords/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to delete password')
      }

      setPasswords(passwords.filter((p) => p.id !== id))
    } catch (error) {
      console.error('Failed to delete password:', error)
      alert('Failed to delete password. Please try again.')
    }
  }

  const handleFormSuccess = () => {
    fetchPasswords()
    setIsFormOpen(false)
    setEditingPassword(null)
  }

  const handleLogout = () => {
    sessionStorage.clear()
    router.push('/login')
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <Key className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <nav className="bg-white dark:bg-gray-800 border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <Key className="h-6 w-6 text-primary" />
              <h1 className="text-xl font-bold">Password Manager</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                onClick={() => router.push('/settings')}
              >
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
              <Button variant="ghost" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold">My Passwords</h2>
            <p className="text-muted-foreground">
              {passwords.length} password{passwords.length !== 1 ? 's' : ''} saved
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsGeneratorOpen(true)}>
              Generate Password
            </Button>
            <Button onClick={handleAddPassword}>
              <Plus className="h-4 w-4 mr-2" />
              Add Password
            </Button>
          </div>
        </div>

        <PasswordList
          passwords={passwords}
          onEdit={handleEditPassword}
          onDelete={handleDeletePassword}
        />
      </main>

      <PasswordForm
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        onSuccess={handleFormSuccess}
        initialData={editingPassword || undefined}
      />

      <PasswordGenerator
        open={isGeneratorOpen}
        onOpenChange={setIsGeneratorOpen}
        onPasswordGenerated={(password) => {
          // This will be handled by the form component
          setIsGeneratorOpen(false)
        }}
      />
    </div>
  )
}

