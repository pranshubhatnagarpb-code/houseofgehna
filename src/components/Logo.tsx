import { cn } from '@/lib/utils'
import { LOGO_HEIGHT, LOGO_WIDTH } from './logo-dimensions'

interface LogoProps {
  /** 'color' on white surfaces, 'white' on brand green. */
  variant?: 'color' | 'white'
  className?: string
}

/**
 * The only place the logo is rendered. To swap in a properly vectorised logo,
 * replace public/logo.svg and public/logo-white.svg and update logo-dimensions.ts.
 */
export function Logo({ variant = 'color', className }: LogoProps) {
  return (
    <img
      src={variant === 'white' ? '/logo-white.svg' : '/logo.svg'}
      alt="House of Gehna — Silver & Gold Polish Jewellery"
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      className={cn('h-auto select-none', className)}
      draggable={false}
      decoding="async"
    />
  )
}
