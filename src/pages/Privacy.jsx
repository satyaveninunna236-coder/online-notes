import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Database, ShieldAlert, Mic, EyeOff } from "lucide-react";
import SeoHead from "../components/SeoHead";
import PublicShell from "../components/PublicShell";

export default function Privacy() {
  return (
    <PublicShell>
      <SeoHead routeKey="privacy" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 md:px-12 py-10 sm:py-14">
        <nav aria-label="Breadcrumb" className="text-xs sm:text-sm text-gray-600 dark:text-slate-400 mb-6">
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="hover:text-blue-700 dark:hover:text-blue-400 underline-offset-2 hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-gray-900 dark:text-white">
              Privacy &amp; Local Storage
            </li>
          </ol>
        </nav>

        <header className="mb-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-4">
            Privacy, Offline Storage &amp; Note Locking
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-gray-600 dark:text-slate-300">
            A clear, accurate overview of where Scribyx Notes stores your notes, how password locking behaves, and what permissions the application requests.
          </p>
        </header>

        <div className="space-y-6">
          <section className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-3">
              <Database size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Local-First Storage in Your Browser
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300 mb-3">
              Scribyx Notes does not require an account and stores your notes locally on your device using browser <strong>IndexedDB</strong> (powered by Dexie.js) alongside a synchronized <strong>localStorage</strong> fallback. Your written notes, pasted images, and theme preferences stay in your browser profile.
            </p>
            <p className="text-sm leading-relaxed text-gray-600 dark:text-slate-400">
              <strong>Important:</strong> Because notes are stored locally inside your browser rather than synced to a remote cloud server, clearing site data, clearing IndexedDB/browser storage, or using private/incognito sessions will remove saved notes once the session ends. Back up important text separately if you plan to reset your browser.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-3">
              <ShieldAlert size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                How Password Locking Works
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300">
              When you set a password on a note, Scribyx Notes hides the note behind a lock prompt and encodes the note body locally in browser storage until the matching password is entered. This protects notes from casual viewing on your screen or shared tabs, but because it is client-side encoding without remote key management, forgotten passwords cannot be recovered and it should not be treated as a substitute for dedicated password managers or hardware-encrypted vaults for high-risk secrets.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-3">
              <Mic size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Microphone &amp; Voice Recognition
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300">
              Microphone access is only requested when you explicitly open the Voice-to-Text recorder inside the workspace toolbar. Speech transcription uses your browser&apos;s built-in Web Speech API, which may transmit audio to your browser vendor&apos;s speech recognition service according to your browser&apos;s own privacy policy.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-3">
              <EyeOff size={22} className="text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                No Third-Party Ad Trackers
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-slate-300">
              The Scribyx Notes web application contains no third-party advertising networks or behavioral analytics trackers. When you open the rich text workspace, Google Fonts stylesheets are loaded to provide the editor&apos;s font family picker, and offline caching stores assets locally via the Workbox service worker.
            </p>
          </section>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            to="/notes"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm transition-colors"
          >
            <span>Open Notes Workspace</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            to="/guide"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-gray-300 dark:border-white/15 hover:bg-white dark:hover:bg-white/10 text-gray-800 dark:text-slate-200 font-semibold text-sm transition-colors"
          >
            <span>Read User Guide</span>
          </Link>
        </div>
      </main>
    </PublicShell>
  );
}
