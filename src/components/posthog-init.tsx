'use client'

import { useEffect } from 'react'
import { initPostHog, posthog } from '@/lib/posthog'

/** Liga o PostHog em todas as páginas (visitas e gravação de sessão). */
export function PostHogInit() {
  useEffect(() => {
    initPostHog()
  }, [])
  return null
}

/** Associa as visitas ao usuário logado pelo id do Supabase (sem nome nem e-mail). */
export function PostHogIdentify({ userId }: { userId: string }) {
  useEffect(() => {
    initPostHog()
    if (posthog.__loaded && userId && posthog.get_distinct_id() !== userId) {
      posthog.identify(userId)
    }
  }, [userId])
  return null
}

/** Esquece o usuário no navegador ao sair da conta. */
export function resetPostHog() {
  if (posthog.__loaded) posthog.reset()
}
