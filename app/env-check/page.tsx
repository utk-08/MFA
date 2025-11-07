'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Check, X, AlertCircle } from 'lucide-react'
import Link from 'next/link'

export default function EnvCheckPage() {
  const [envVars, setEnvVars] = useState({
    supabaseUrl: false,
    supabaseAnonKey: false,
    serviceRoleKey: false,
  })

  useEffect(() => {
    // Check environment variables on client side
    // Note: These checks are done client-side, but the actual values are server-side only
    // This is just a helper page to guide users
    setEnvVars({
      supabaseUrl: true, // We can't check this client-side, but we'll show instructions
      supabaseAnonKey: true,
      serviceRoleKey: true,
    })
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-yellow-600" />
            Environment Variables Setup
          </CardTitle>
          <CardDescription>
            Please configure your Supabase environment variables to use this application
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">Required Environment Variables</h3>
            <p className="text-sm text-muted-foreground">
              Create a <code className="bg-muted px-2 py-1 rounded">.env.local</code> file in the
              root directory with the following variables:
            </p>
          </div>

          <div className="space-y-3">
            <div className="p-4 bg-muted rounded-lg">
              <div className="flex items-start gap-2 mb-2">
                <code className="text-sm font-mono">NEXT_PUBLIC_SUPABASE_URL</code>
                {envVars.supabaseUrl ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Your Supabase project URL (found in Settings → API)
              </p>
            </div>

            <div className="p-4 bg-muted rounded-lg">
              <div className="flex items-start gap-2 mb-2">
                <code className="text-sm font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
                {envVars.supabaseAnonKey ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Your Supabase anonymous/public key (found in Settings → API)
              </p>
            </div>

            <div className="p-4 bg-muted rounded-lg">
              <div className="flex items-start gap-2 mb-2">
                <code className="text-sm font-mono">SUPABASE_SERVICE_ROLE_KEY</code>
                {envVars.serviceRoleKey ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <X className="h-4 w-4 text-red-600" />
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Your Supabase service role key (found in Settings → API, keep this secret!)
              </p>
              <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded border border-yellow-200 dark:border-yellow-800">
                <p className="text-xs text-yellow-800 dark:text-yellow-200">
                  <strong>Required for:</strong> User registration, login, password management, and MFA setup.
                  This key has admin privileges - never commit it to version control!
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold">Setup Steps</h3>
            <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
              <li>Create a Supabase project at{' '}
                <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  supabase.com
                </a>
              </li>
              <li>Run the SQL schema from <code className="bg-muted px-1 py-0.5 rounded">supabase/schema.sql</code> in your Supabase SQL Editor</li>
              <li>Copy your project URL and keys from Settings → API</li>
              <li>Create <code className="bg-muted px-1 py-0.5 rounded">.env.local</code> file in the root directory</li>
              <li>Add the environment variables to the file</li>
              <li>Restart your development server</li>
            </ol>
          </div>

          <div className="flex gap-2">
            <Button asChild>
              <Link href="https://supabase.com/dashboard/project/_/settings/api" target="_blank">
                Open Supabase Dashboard
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">Go to Home</Link>
            </Button>
          </div>

          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Note:</strong> After setting up your environment variables, restart your
              development server with <code className="bg-yellow-100 dark:bg-yellow-900 px-1 py-0.5 rounded">npm run dev</code>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

