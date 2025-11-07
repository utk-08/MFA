'use client'

import { PasswordCard } from './PasswordCard'
import { SearchBar } from './SearchBar'
import { useState, useMemo } from 'react'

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

interface PasswordListProps {
  passwords: Password[]
  onEdit: (password: Password) => void
  onDelete: (id: string) => void
}

export function PasswordList({ passwords, onEdit, onDelete }: PasswordListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const categories = useMemo(() => {
    const cats = new Set<string>()
    passwords.forEach((p) => {
      if (p.category) cats.add(p.category)
    })
    return Array.from(cats).sort()
  }, [passwords])

  const filteredPasswords = useMemo(() => {
    return passwords.filter((password) => {
      const matchesSearch =
        password.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        password.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (password.websiteUrl &&
          password.websiteUrl.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (password.notes && password.notes.toLowerCase().includes(searchQuery.toLowerCase()))

      const matchesCategory = !categoryFilter || password.category === categoryFilter

      return matchesSearch && matchesCategory
    })
  }, [passwords, searchQuery, categoryFilter])

  return (
    <div className="space-y-4">
      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        categoryFilter={categoryFilter}
        onCategoryChange={setCategoryFilter}
        categories={categories}
      />

      {filteredPasswords.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          {passwords.length === 0
            ? 'No passwords saved yet. Click "Add Password" to get started!'
            : 'No passwords match your search criteria.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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

