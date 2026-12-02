import React from "react";
import { renderToString } from "react-dom/server";
import { Link, StaticRouter } from "react-router-dom";
import { NetworkProvider } from "./context/NetworkContext";
import { AppRoutes } from "./App";
import SeoHead from "./components/SeoHead";
import { buildJsonLdGraph, ROUTE_SEO, SITE_NAME } from "./lib/seoConfig";

function NotesPrerenderShell() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900 dark:bg-[#1a1a1a] dark:text-white">
      <SeoHead routeKey="notes" />
      <header className="border-b border-gray-200 dark:border-gray-800 px-6 py-4 flex items-center justify-between">
        <Link to="/" className="font-bold text-base tracking-wide">
          SCRIBYX
        </Link>
        <nav aria-label="Workspace navigation" className="flex items-center gap-4 text-sm">
          <Link to="/" className="hover:underline">
            Home
          </Link>
          <Link to="/guide" className="hover:underline">
            User Guide
          </Link>
          <Link to="/privacy" className="hover:underline">
            Privacy
          </Link>
        </nav>
      </header>
      <main className="flex-1 max-w-3xl mx-auto px-6 py-12 flex flex-col justify-center">
        <h1 className="text-3xl font-bold mb-4">Scribyx Notes Workspace</h1>
        <p className="text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
          Create, edit, search, dictate, and lock rich text notes directly in
          your browser. Notes are persisted locally in IndexedDB so your
          workspace remains fast and available offline.
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-gray-700 dark:text-gray-300 mb-6">
          <li>Rich text formatting: H1–H4 headings, lists, links, colors, fonts, and resizable tables</li>
          <li>Voice-to-text dictation via built-in browser speech recognition</li>
          <li>Command Palette (Cmd/Ctrl + K) and in-note highlight search (Cmd/Ctrl + F)</li>
          <li>Client-side password locking for private notes</li>
        </ul>
        <noscript>
          <p className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm">
            JavaScript is required to run the interactive Scribyx Notes rich text
            editor and local IndexedDB storage. Please enable JavaScript in your
            browser to open the editor, or read the{" "}
            <Link to="/guide" className="underline font-semibold">
              User Guide
            </Link>
            .
          </p>
        </noscript>
      </main>
    </div>
  );
}

export function renderRoute(url) {
  return renderToString(
    <NetworkProvider>
      <StaticRouter location={url}>
        <AppRoutes notesElement={<NotesPrerenderShell />} />
      </StaticRouter>
    </NetworkProvider>
  );
}

export { buildJsonLdGraph, ROUTE_SEO, SITE_NAME };
