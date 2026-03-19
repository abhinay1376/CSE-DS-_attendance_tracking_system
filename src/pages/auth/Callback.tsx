import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchAuthSession } from 'aws-amplify/auth'
import { useAuthStore } from '@/store/authStore'
import { ROLE_HOME } from '@/types'
import { Button } from '@/components/ui/button'
import { buildAuthUserFromSessionTokens } from '@/lib/auth'

const messages = [
  'Verifying your identity...',
  'Checking your role...',
  'Loading your dashboard...',
]

export default function Callback() {
  const navigate = useNavigate()
  const [msgIdx, setMsgIdx] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const interval = setInterval(() => {
      setMsgIdx((i) => (i + 1) % messages.length)
    }, 1500)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    async function handleCallback() {
      try {
        const params = new URLSearchParams(window.location.search)
        const oauthError = params.get('error')
        const oauthDescription = params.get('error_description')
        if (oauthError) {
          throw new Error(oauthDescription ?? oauthError)
        }

        const session = await fetchAuthSession()
        const user = buildAuthUserFromSessionTokens(session.tokens)
        if (!user) {
          throw new Error('No valid role found. Ensure Cognito tokens include faculty, hod, or student role claims.')
        }

        useAuthStore.getState().setUser(user)
        navigate(ROLE_HOME[user.role], { replace: true })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed')
      }
    }

    void handleCallback()
  }, [navigate])

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <div className="text-center space-y-2">
          <p className="text-destructive font-semibold">Authentication failed</p>
          <p className="text-muted-foreground text-sm">{error}</p>
        </div>
        <Button variant="outline" onClick={() => navigate('/login', { replace: true })}>
          Back to Login
        </Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
      <div className="h-8 w-8 rounded-lg gradient-primary animate-pulse" />
      <p className="text-sm text-muted-foreground transition-all duration-500">
        {messages[msgIdx]}
      </p>
    </div>
  )
}
