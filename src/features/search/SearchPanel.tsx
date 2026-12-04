"use client";

import { useMemo, useState } from "react";
import { Input, Tabs } from "@prajwalrao/me-wi";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import type { SearchMode, SearchPanelProps } from "./types/search";
import { searchFiles } from "./search-files";

export function SearchPanel({ files, onSelectFile }: SearchPanelProps) {
  const [mode, setMode] = useState<SearchMode>("files");
  const [query, setQuery] = useState("");
  const results = useMemo(
    () => searchFiles(files, query, mode),
    [files, mode, query],
  );

  return (
    <>
      <div className="panel-heading">
        <span>Search</span>
      </div>
      <div className="panel-content search-panel">
        <Input
          aria-label={mode === "files" ? "Search files" : "Search code"}
          className="search-input"
          onChange={(event) => setQuery(event.target.value)}
          placeholder={mode === "files" ? "Find a file…" : "Find in files…"}
          size="s"
          type="search"
          value={query}
        />
        <div className="search-tabs">
          <Tabs
            items={[
              { label: "Files", value: "files" },
              { label: "Code", value: "code" },
            ]}
            onChange={(value) => setMode(value as SearchMode)}
            size="s"
            tabsVariant="flat"
            value={mode}
          />
        </div>
        <div aria-live="polite">
          {query.trim() ? (
            <p className="search-results-label">
              {results.length} {mode === "files" ? "files" : "matches"}
            </p>
          ) : (
            <p className="search-results-label">
              <SearchRoundedIcon
                aria-hidden="true"
                sx={{ fontSize: 13, verticalAlign: "middle", mr: 0.5 }}
              />
              Search this workspace
            </p>
          )}
          {query.trim() && results.length === 0 && (
            <div className="search-empty">No matches found. Try another term.</div>
          )}
          {results.map((result, index) => (
            <button
              className="search-result"
              key={`${result.path}-${result.line ?? index}`}
              onClick={() => onSelectFile(result.path)}
              type="button"
            >
              <strong>{result.path.split("/").at(-1)}</strong>
              <span>
                {result.path}
                {result.line ? `:${result.line}  ${result.text}` : ""}
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
