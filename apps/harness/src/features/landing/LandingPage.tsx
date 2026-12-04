import Link from "next/link";
import { Badge } from "@prajwalrao/me-wi";
import { HarnessBrand } from "@/features/brand/HarnessBrand";

const exampleAgents = [
  { name: "Planner", role: "Task breakdown" },
  { name: "Builder", role: "Implementation" },
  { name: "Reviewer", role: "Review changes" },
];

export function LandingPage() {
  return (
    <main className="landing-page" data-theme="me-wi-light">
      <header className="public-header">
        <HarnessBrand />
        <nav aria-label="Main navigation" className="public-nav">
          <Link href="/workspace">Workspace</Link>
          <Link href="/login">Sign in</Link>
          <Link className="public-nav-cta" href="/signup">Create account</Link>
        </nav>
      </header>

      <section aria-labelledby="landing-title" className="landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow">A workbench for agent-led tasks</p>
          <h1 id="landing-title">Give agents the task. Keep the work in view.</h1>
          <p className="landing-description">
            Harness brings coding, research, browser work, and agent
            coordination into one model-agnostic workspace.
          </p>
          <div className="landing-actions">
            <Link className="landing-primary" href="/signup">Create an account</Link>
            <Link className="landing-secondary" href="/login">Sign in</Link>
          </div>
          <p className="landing-note">
            Sign-in and runtime connections are not configured in this preview.
          </p>
        </div>

        <aside aria-label="Static agent run preview" className="landing-preview">
          <div className="preview-heading">
            <div>
              <span>Example task</span>
              <strong>Review a change and summarize risks</strong>
            </div>
            <Badge color="neutral" size="s" variant="soft">UI preview</Badge>
          </div>
          <ol className="preview-agents">
            {exampleAgents.map(({ name, role }) => (
              <li key={name}>
                <span className="preview-agent-mark" aria-hidden="true">
                  {name.slice(0, 1)}
                </span>
                <span className="preview-agent-copy">
                  <strong>{name}</strong>
                  <span>{role}</span>
                </span>
                <span className="preview-agent-state">Waiting</span>
              </li>
            ))}
          </ol>
          <p className="preview-footnote">
            Static example only. No agent run has started.
          </p>
        </aside>
      </section>

      <section aria-labelledby="workbench-title" className="landing-capabilities">
        <h2 id="workbench-title">The task stays in one workspace</h2>
        <ul>
          <li>
            <strong>Build</strong>
            <span>Code editor, terminal, repository tree, and search.</span>
          </li>
          <li>
            <strong>Coordinate</strong>
            <span>Agent roles, provider choices, and task routing.</span>
          </li>
          <li>
            <strong>Connect</strong>
            <span>UI foundations for browser, MCP, and Google Workspace tools.</span>
          </li>
        </ul>
      </section>

      <footer className="public-footer">
        <span>Harness</span>
        <Link href="/workspace">Open workspace preview</Link>
      </footer>
    </main>
  );
}
