import type { ResolvedConfig } from '@/config/types'

/**
 * Text that differs between the UK and the US: a US branch (one paid in dollars)
 * says "ZIP code" where others say "postcode". Each such string has a `_us` twin.
 */
export function regionalText(config: ResolvedConfig, key: string, replacements?: Record<string, unknown>): string {
  return config.get_text(config.currency.code === 'USD' ? `${key}_us` : key, replacements)
}
