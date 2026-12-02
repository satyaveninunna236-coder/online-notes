import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Moon, Sun, ArrowRight } from "lucide-react";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/guide", label: "User Guide" },
  { to: "/privacy", label: "Privacy" },
];

export default function PublicShell({
  children,
  showBackgroundDecor = false,
}) {
  const location = useLocation();
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const isDark =
          localStorage.getItem("darkMode") === "true" ||
          document.documentElement.classList.contains("dark");
        setDarkMode(isDark);
        document.documentElement.classList.toggle("dark", isDark);
      } catch {
        // Ignore storage restrictions
      }
    };

    syncFromStorage();
    window.addEventListener("storage", syncFromStorage);
    return () => window.removeEventListener("storage", syncFromStorage);
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next);
    }
    try {
      localStorage.setItem("darkMode", String(next));
      import("../lib/db")
        .then(({ db }) => db.settings.put({ key: "darkMode", value: next }))
        .catch(() => {});
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden relative flex flex-col transition-colors duration-300 bg-gradient-to-br from-gray-50 via-white to-blue-100 text-gray-900 dark:from-[#0B0F19] dark:via-[#0E1628] dark:to-[#0B0F19] dark:text-slate-100">
      {showBackgroundDecor && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none tech-grid opacity-30 md:opacity-50 z-0"
        />
      )}

      <header className="relative z-30 border-b border-gray-200/70 dark:border-white/10 backdrop-blur-md bg-white/75 dark:bg-[#0B0F19]/75">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-gray-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg px-1 py-0.5"
          >
            <img
              src="/icons/icon-192.png"
              alt="Scribyx Notes logo"
              width={32}
              height={32}
              className="w-8 h-8 rounded-lg object-cover shadow-xs"
            />
            <span>Scribyx Notes</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 sm:gap-2"
          >
            {NAV_LINKS.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-gray-700 hover:text-gray-950 hover:bg-gray-100/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? "Switch to light theme" : "Switch to dark theme"}
              title={darkMode ? "Switch to light theme" : "Switch to dark theme"}
              className="p-2 rounded-lg text-gray-700 hover:text-gray-950 hover:bg-gray-100/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <Link
              to="/notes"
              className="hidden sm:inline-flex items-center gap-1.5 ml-1 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <span>Open App</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>

      <div className="relative z-20 flex-1 flex flex-col">{children}</div>

      <footer className="relative z-20 border-t border-gray-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0B0F19]/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-gray-700 dark:text-slate-300">
            <span className="font-semibold text-gray-900 dark:text-white">
              Scribyx Notes
            </span>
            <span className="hidden sm:inline text-gray-400" aria-hidden="true">
              ·
            </span>
            <p className="text-xs text-gray-600 dark:text-slate-400">
              Developed by{" "}
              <a
                href="https://anilsai-portfolio.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-gray-900 dark:text-slate-100 underline decoration-blue-600/50 underline-offset-2 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
              >
                Anil Sai Nunna
              </a>
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-gray-700 dark:text-slate-300"
          >
            <Link to="/notes" className="hover:text-blue-700 dark:hover:text-blue-400">
              Notes Workspace
            </Link>
            <Link to="/guide" className="hover:text-blue-700 dark:hover:text-blue-400">
              User Guide &amp; Shortcuts
            </Link>
            <Link to="/privacy" className="hover:text-blue-700 dark:hover:text-blue-400">
              Privacy &amp; Storage
            </Link>
            <a
              href="https://github.com/Anil-sai0418/online-notes"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-700 dark:hover:text-blue-400"
            >
              GitHub
            </a>
          </nav>

          <p className="text-xs text-gray-600 dark:text-slate-400">
            © 2026 Scribyx Notes. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
