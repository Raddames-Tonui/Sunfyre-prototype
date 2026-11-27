import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/context/AuthContext'
import { AuthShell } from '@/auth/AuthShell'
import { Button } from '@/components/ui/Button'
import '../css/routes/auth.css'

export const Route = createFileRoute('/auth/mfa-enroll')({ component: MfaEnrollPage })

/**
 * The API can require customers to enrol in MFA (GATE = MFA_ENROLL). The enrolment UI lives in
 * the backoffice today; the storefront only needs to hold the customer here instead of letting
 * every call 403. Wire /auth/mfa/enroll/begin + /confirm here when customers need it.
 */
function MfaEnrollPage() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  return (
    <AuthShell title="Set up two-step verification" sub="Your account needs two-step verification before you can continue.">
      <Button variant="outline" size="lg" fullWidth onClick={() => void logout().then(() => navigate({ to: '/login' }))}>Sign out</Button>
    </AuthShell>
  )
}
