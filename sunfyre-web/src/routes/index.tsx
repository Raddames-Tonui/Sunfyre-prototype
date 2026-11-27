import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";
import { gatePath } from "@/auth/utils/Authevents.ts";


export const Route = createFileRoute("/")({ component: RootRedirect });

function RootRedirect() {
  const { user, gate } = useAuth();
  return <Navigate to={(user ? (gate ? gatePath(gate) : "/dashboard") : "/auth/login") as any} replace />;
}