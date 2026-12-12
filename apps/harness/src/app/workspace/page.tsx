import Link from "next/link";
import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";
import { checkPermission, requireSession } from "@/features/auth/access";

// Server component. Session and workspace:read are enforced on the server.
export default async function WorkspacePage() {
  await requireSession();
  const access = await checkPermission("workspace:read");
  if (access !== "granted") {
    return (
      <main className="mock-access-page">
        <section aria-labelledby="access-title" className="mock-access-panel">
          <h1 id="access-title">Workspace access denied</h1>
          <p>
            Your account is signed in, but it lacks the workspace:read permission.
            Ask an administrator for access.
          </p>
          <Link href="/">Back to landing page</Link>
        </section>
      </main>
    );
  }
  return <WorkspaceShell />;
}
