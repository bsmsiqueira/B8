import posthog from 'posthog-js'

/**
 * Inicializa o PostHog no navegador (uma vez só).
 * Token e host vêm das variáveis NEXT_PUBLIC_POSTHOG_* da Vercel; sem elas, nada é enviado.
 * Gravação de sessão: todo campo digitado é mascarado, porque os escritórios
 * digitam dados dos clientes deles.
 */
export function initPostHog() {
  if (typeof window === 'undefined') return
  if (posthog.__loaded) return

  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST
  if (!token || !host) return

  posthog.init(token, {
    api_host: host,
    defaults: '2026-08-30',
    person_profiles: 'identified_only',
    session_recording: {
      maskAllInputs: true,
    },
  })
}

export { posthog }
