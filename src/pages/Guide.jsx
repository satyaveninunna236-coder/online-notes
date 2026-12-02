import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Keyboard, Mic, LockKeyhole, Download, Table2 } from "lucide-react";
import SeoHead from "../components/SeoHead";
import PublicShell from "../components/PublicShell";

const SHORTCUTS = [
  { keys: "Cmd / Ctrl + K", action: "Open Command Palette for fuzzy note search or quick note creation" },
  { keys: "Cmd / Ctrl + F", action: "Search and highlight matching text inside the active note" },
  { keys: "Cmd / Ctrl + Enter", action: "Create a new note immediately" },
  { keys: "Cmd / Ctrl + Shift + F or F11", action: "Toggle distraction-free fullscreen mode" },
  { keys: "Ctrl + Backspace / Delete", action: "Request deletion of the currently open note" },
  { keys: "Arrow Up / Arrow Down", action: "Move between notes in the sidebar list" },
  { keys: "Cmd / Ctrl + B / I / U", action: "Toggle Bold, Italic, or Underline formatting in the editor" },
  { keys: "Cmd / Ctrl + Z / Shift + Z", action: "Undo or Redo editor changes" },
];

export default function Guide() {
  return (
    <PublicShell>
      <SeoHead routeKey="guide" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 md:px-12 py-10 sm:py-14">
        <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-gray-600 dark:text-slate-400 mb-6">
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-2 hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-gray-900 dark:text-white">
              User Guide &amp; Keyboard Shortcuts
            </li>
          </ol>
        </nav>

        <header className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-4">
            Scribyx Notes User Guide &amp; Keyboard Shortcuts
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-gray-600 dark:text-slate-300">
            Learn how to format rich text notes, insert tables and images, dictate notes with voice-to-text, lock sensitive notes locally, and install Scribyx Notes as an offline Progressive Web App.
          </p>
        </header>

        <div className="space-y-8">
          <section
            aria-labelledby="guide-formatting"
            className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8"
          >
            <div className="flex items-center gap-3 mb-3">
              <Table2 size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 id="guide-formatting" className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                How to format rich text, tables, and images
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300 mb-4">
              Every note opens inside a TipTap rich text editor paired with a dedicated title field and automatic relative edit timestamps.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-gray-700 dark:text-slate-300">
              <li>
                <strong>Text Styles &amp; Typography:</strong> Switch between Paragraph and Headings H1–H4, apply bold, italic, underline, strikethrough, inline code, bullet lists, numbered lists, text colors, 14 font sizes (11px–48px), and 16 font families.
              </li>
              <li>
                <strong>Tables:</strong> Open the Table dropdown in the desktop toolbar to insert a 3×3 header table, then add or remove rows and columns while your cursor is inside any table cell.
              </li>
              <li>
                <strong>Images &amp; Links:</strong> Paste clipboard images directly into the editor, upload image files from your device, insert image URLs, or attach clickable hyperlinks.
              </li>
            </ul>
          </section>

          <section
            aria-labelledby="guide-shortcuts"
            className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8"
          >
            <div className="flex items-center gap-3 mb-4">
              <Keyboard size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 id="guide-shortcuts" className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                Keyboard Shortcuts Reference
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-white/10">
                    <th className="py-3 pr-4 font-semibold text-gray-900 dark:text-white">Shortcut</th>
                    <th className="py-3 font-semibold text-gray-900 dark:text-white">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                  {SHORTCUTS.map((item) => (
                    <tr key={item.keys}>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <kbd className="px-2 py-1 text-xs font-mono rounded-md bg-gray-100 dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-800 dark:text-slate-100">
                          {item.keys}
                        </kbd>
                      </td>
                      <td className="py-3 text-gray-700 dark:text-slate-300">{item.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section
            aria-labelledby="guide-voice"
            className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8"
          >
            <div className="flex items-center gap-3 mb-3">
              <Mic size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 id="guide-voice" className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                Voice-to-Text Dictation
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300">
              Click the microphone button in the toolbar to launch continuous speech recognition (<code>en-US</code>) powered by your browser&apos;s Web Speech API. You can pause, clear, copy, or click <strong>Insert Text</strong> to place the transcript directly into your note. Note that Web Speech API support varies by browser (Chromium-based browsers such as Chrome and Edge provide full support).
            </p>
          </section>

          <section
            aria-labelledby="guide-lock"
            className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8"
          >
            <div className="flex items-center gap-3 mb-3">
              <LockKeyhole size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 id="guide-lock" className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                Locking &amp; Unlocking Private Notes
              </h2>
            </div>
            <ol className="list-decimal pl-5 space-y-2 text-sm sm:text-base text-gray-700 dark:text-slate-300">
              <li>Open the three-dot <strong>More options</strong> menu in the note toolbar and choose <strong>Set Password</strong>.</li>
              <li>Enter a password of at least 4 characters. Your note immediately switches to a locked screen.</li>
              <li>Click <strong>Unlock Note</strong> and enter your password whenever you want to view or edit it again, or choose <strong>Remove Password</strong> from the menu once unlocked.</li>
            </ol>
          </section>

          <section
            aria-labelledby="guide-pwa"
            className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8"
          >
            <div className="flex items-center gap-3 mb-3">
              <Download size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 id="guide-pwa" className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                Installing Scribyx Notes Offline (PWA)
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300 mb-3">
              Because Scribyx Notes ships with a Web App Manifest and Workbox service worker, you can install it like a native desktop or mobile app:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-gray-700 dark:text-slate-300">
              <li>
                <strong>Desktop Chrome / Edge / Brave:</strong> Click the install icon in the browser address bar or select <strong>Download App</strong> from the workspace More Options menu.
              </li>
              <li>
                <strong>Android Chrome:</strong> Open the browser menu and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </li>
              <li>
                <strong>iOS / iPadOS Safari:</strong> Tap the Share button and choose <strong>Add to Home Screen</strong>.
              </li>
            </ul>
          </section>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            to="/notes"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm transition-colors"
          >
            <span>Launch Notes Workspace</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            to="/privacy"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-gray-300 dark:border-white/15 hover:bg-white dark:hover:bg-white/10 text-gray-800 dark:text-slate-200 font-semibold text-sm transition-colors"
          >
            <span>Privacy &amp; Local Storage Policy</span>
          </Link>
        </div>
      </main>
    </PublicShell>
  );
}
