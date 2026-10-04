import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface AnnouncementBarProps {
  messages: readonly string[]
  intervalMs?: number
}

export function AnnouncementBar({ messages, intervalMs = 4500 }: AnnouncementBarProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (messages.length < 2 || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % messages.length), intervalMs)
    return () => window.clearInterval(id)
  }, [messages.length, intervalMs, paused])

  if (messages.length === 0) return null

  return (
    <div
      className="bg-brand text-white"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="container-page relative flex h-9 items-center justify-center overflow-hidden">
        {messages.map((message, i) => (
          <p
            key={message}
            aria-hidden={i !== index}
            className={cn(
              'absolute inset-x-4 text-center text-[11px] font-medium uppercase tracking-[0.16em] transition-all duration-500 sm:text-xs',
              i === index ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
            )}
          >
            {message}
          </p>
        ))}
      </div>
    </div>
  )
}
