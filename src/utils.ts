import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Combina clases de Tailwind sin duplicados (lo usan los componentes de shadcn). */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** 0.4180 → "41,80 %" */
export function formatPercent(value: number, decimals = 2): string {
  return `${(value * 100).toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} %`
}

/** Número con decimales fijos y coma decimal. */
export function formatNumber(value: number, decimals = 4): string {
  return value.toLocaleString('es-CO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}
