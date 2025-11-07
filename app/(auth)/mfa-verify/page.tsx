import { MFAVerification } from '@/components/auth/MFAVerification'

export default function MFAVerifyPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <MFAVerification />
    </div>
  )
}

