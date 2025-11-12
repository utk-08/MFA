'use client'

import { PasswordCard } from './PasswordCard'
import { SearchBar } from './SearchBar'
import { useState, useMemo } from 'react'
import { Grid3x3, List, LayoutGrid } from 'lucide-react'
import { Button } from '@/components/ui/button'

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

interface PasswordListProps {
  passwords: Password[]
  onEdit: (password: Password) => void
  onDelete: (id: string) => void
}

type ViewMode = 'grid' | 'list'

export function PasswordList({ passwords, onEdit, onDelete }: PasswordListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')

  const categories = useMemo(() => {
    const cats = new Set<string>()
    passwords.forEach((p) => {
      if (p.category) cats.add(p.category)
    })
    return Array.from(cats).sort()
  }, [passwords])

  const filteredPasswords = useMemo(() => {
    return passwords.filter((password) => {
      const searchLower = searchQuery.toLowerCase()
      const matchesSearch =
        password.title.toLowerCase().includes(searchLower) ||
        (password.username && password.username.toLowerCase().includes(searchLower)) ||
        (password.websiteUrl &&
          password.websiteUrl.toLowerCase().includes(searchLower)) ||
        (password.notes && password.notes.toLowerCase().includes(searchLower))

      const matchesCategory = !categoryFilter || password.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [passwords, searchQuery, categoryFilter])

  const stats = useMemo(() => {
    return {
      total: passwords.length,
      filtered: filteredPasswords.length,
      categories: categories.length,
    }
  }, [passwords.length, filteredPasswords.length, categories.length])

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <div className="space-y-4">
        <SearchBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          categoryFilter={categoryFilter}
          onCategoryChange={setCategoryFilter}
          categories={categories}
        />

        {/* Stats and View Toggle */}
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {stats.filtered === stats.total ? (
              <span>
                Showing <strong>{stats.total}</strong> password{stats.total !== 1 ? 's' : ''}
                {stats.categories > 0 && ` across ${stats.categories} categor${stats.categories !== 1 ? 'ies' : 'y'}`}
              </span>
            ) : (
              <span>
                Showing <strong>{stats.filtered}</strong> of <strong>{stats.total}</strong> password
                {stats.total !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground mr-2">View:</span>
            <div className="flex border rounded-md">
              <Button
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                className="rounded-r-none"
                onClick={() => setViewMode('grid')}
                title="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                className="rounded-l-none"
                onClick={() => setViewMode('list')}
                title="List view"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Password Cards */}
      {filteredPasswords.length === 0 ? (
        <div className="text-center py-16">
          <div className="max-w-md mx-auto space-y-4">
            <div className="h-16 w-16 mx-auto rounded-full bg-muted flex items-center justify-center">
              <Grid3x3 className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">
                {passwords.length === 0
                  ? 'No passwords saved yet'
                  : 'No passwords match your search'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {passwords.length === 0
                  ? 'Click "Add Password" to start storing your passwords securely.'
                  : 'Try adjusting your search or filter criteria.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'
              : 'space-y-4'
          }
        >
          {filteredPasswords.map((password) => (
            <PasswordCard
              key={password.id}
              password={password}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}
