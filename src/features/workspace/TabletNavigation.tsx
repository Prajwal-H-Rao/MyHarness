"use client";

import { Tabs } from "@prajwalrao/me-wi";
import type { TabletNavigationProps, TabletWorkspaceView } from "./types/workspace";

export function TabletNavigation({
  activeView,
  onViewChange,
}: TabletNavigationProps) {
  return (
    <nav aria-label="Tablet workspace views" className="tablet-navigation">
      <Tabs
        items={[
          { label: "Workspace", value: "workspace" },
          { label: "Files & tools", value: "tools" },
          { label: "Agents", value: "agents" },
        ]}
        onChange={(value) => onViewChange(value as TabletWorkspaceView)}
        size="s"
        tabsVariant="flat"
        value={activeView}
      />
    </nav>
  );
}
