'use client'

import { Moon, Sun } from 'lucide-react'

export function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="สลับโหมดสว่างกับมืด"
      onClick={() => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
        document.documentElement.dataset.theme = next
        localStorage.setItem('theme', next)
      }}
    >
      <Moon className="size-4 dark:hidden" />
      <Sun className="hidden size-4 dark:block" />
    </button>
  )
}
