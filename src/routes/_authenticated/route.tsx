import { useEffect } from "react";
import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { resolveSignedIn } from "@/lib/erp/offline-auth";
import { AppShell } from "@/components/erp/AppShell";

// Client-only gate. Redirecting via a thrown redirect during the first hydration of an
// ssr:false route crashes TanStack's match view, so the gate resolves the session in
// beforeLoad and the component sends signed-out visitors to /auth.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Offline, the session saved on this device keeps the app usable.
    return { signedIn: await resolveSignedIn() };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { signedIn } = Route.useRouteContext();
  const navigate = useNavigate();
  useEffect(() => {
    if (!signedIn) navigate({ to: "/auth", replace: true });
  }, [signedIn, navigate]);
  if (!signedIn) return null;
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
