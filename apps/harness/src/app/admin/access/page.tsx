import Link from "next/link";
import { AccessAdmin } from "@/features/access-admin/AccessAdmin";
import { checkPermission, requireSession } from "@/features/auth/access";

// Server component. Requires a session and auth:admin.
export default async function AdminAccessPage() {
  await requireSession();
  const access = await checkPermission("auth:admin");
  if (access !== "granted") {
    return (
      <main className="mock-access-page">
        <section aria-labelledby="admin-title" className="mock-access-panel">
          <h1 id="admin-title">Admin access required</h1>
          <p>Your account lacks the auth:admin permission.</p>
          <Link href="/workspace">Back to workspace</Link>
        </section>
      </main>
    );
  }
  return (
    <main className="admin-access-page">
      <header className="admin-access-header">
        <h1>Access management</h1>
        <Link href="/workspace">Back to workspace</Link>
      </header>
      <AccessAdmin />
    </main>
  );
}
