import { Amplify } from 'aws-amplify'

function normalizeCognitoDomain(domain: string): string {
  const trimmed = domain.trim().replace(/\/$/, '')
  if (!trimmed) return ''
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

function assertValidAuthEnv(): {
  userPoolId: string
  userPoolClientId: string
  cognitoDomain: string
  appUrl: string
} | null {
  const userPoolId = (import.meta.env.VITE_COGNITO_USER_POOL_ID ?? '').trim()
  const userPoolClientId = (import.meta.env.VITE_COGNITO_CLIENT_ID ?? '').trim()
  const cognitoDomain = normalizeCognitoDomain(import.meta.env.VITE_COGNITO_DOMAIN ?? '')
  const appUrl = (import.meta.env.VITE_APP_URL ?? 'http://localhost:8080').replace(/\/$/, '').trim()

  const values = [userPoolId, userPoolClientId, cognitoDomain]
  const hasPlaceholder = values.some((v) => /^placeholder$/i.test(v))
  const hasMissing = values.some((v) => v.length === 0)

  if (hasPlaceholder || hasMissing) {
    console.error(
      '[auth] Invalid Cognito environment configuration.',
      {
        VITE_COGNITO_USER_POOL_ID: userPoolId || '(missing)',
        VITE_COGNITO_CLIENT_ID: userPoolClientId || '(missing)',
        VITE_COGNITO_DOMAIN: cognitoDomain || '(missing)',
      },
    )
    return null
  }

  return { userPoolId, userPoolClientId, cognitoDomain, appUrl }
}

const authEnv = assertValidAuthEnv()
export const isAuthConfigured = Boolean(authEnv)

function getRuntimeAppUrl(fallbackUrl: string): string {
  if (typeof window === 'undefined') return fallbackUrl
  return window.location.origin.replace(/\/$/, '')
}

if (authEnv) {
  // Use a single deterministic redirect pair so Cognito allowlist can match exactly.
  const runtimeAppUrl = getRuntimeAppUrl(authEnv.appUrl)
  const isLocal = typeof window !== 'undefined' && window.location.hostname === 'localhost'
  const localPort = typeof window !== 'undefined' ? window.location.port : ''
  const redirectSignIn = [
    isLocal && localPort ? `http://localhost:${localPort}/auth/callback` : `${runtimeAppUrl}/auth/callback`,
  ]
  const redirectSignOut = [
    isLocal && localPort ? `http://localhost:${localPort}/login` : `${runtimeAppUrl}/login`,
  ]

  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: authEnv.userPoolId,
        userPoolClientId: authEnv.userPoolClientId,
        loginWith: {
          oauth: {
            domain: authEnv.cognitoDomain,
            scopes: ['email', 'openid', 'profile'],
            redirectSignIn,
            redirectSignOut,
            responseType: 'code' as const,
          },
        },
      },
    },
  })
}
