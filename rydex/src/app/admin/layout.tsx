import type { ReactNode } from 'react'

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="chennai-backdrop min-h-screen bg-home-base">{children}</div>
}
