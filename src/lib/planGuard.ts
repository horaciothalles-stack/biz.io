import { NavigateFunction } from 'react-router-dom'

export type Plan = 'essencial' | 'pro'

export function isPro(plan: Plan | string): boolean {
  return plan === 'pro'
}

export function requirePro(plan: Plan | string, navigate: NavigateFunction): boolean {
  if (!isPro(plan)) {
    navigate('/upgrade')
    return false
  }
  return true
}
