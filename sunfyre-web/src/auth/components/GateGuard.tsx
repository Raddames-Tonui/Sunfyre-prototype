import {useEffect} from "react";
import {useNavigate, useRouterState} from "@tanstack/react-router";
import {useAuth} from "@/context/AuthContext.tsx";
import {gatePath} from "@/auth/utils/Authevents.ts";

/**
 * Mount once inside AuthProvider. While the session is gated (PASSWORD_CHANGE or MFA_ENROLL) the
 * backend answers every endpoint except logout, change-password and MFA enrollment with 403,
 * so the only useful place for the user is the matching screen.
 */
export function GateGuard() {
  const { gate, user } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!user || !gate) {
      return;
    }
    
    const target = gatePath(gate);

    if (pathname !== target) {
      void navigate({ to: target as any, replace: true });
    }
  }, [gate, user, pathname, navigate]);

  return null;
}


