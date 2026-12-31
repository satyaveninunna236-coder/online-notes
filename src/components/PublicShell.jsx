import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "./ui/sheet";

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    // Keep public marketing/guide pages in light mode without overwriting the /notes theme preference
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip relative flex flex-col transition-colors duration-300 bg-gradient-to-br from-gray-50 via-white to-blue-100 text-gray-900 dark:from-[#0B0F19] dark:via-[#0E1628] dark:to-[#0B0F19] dark:text-slate-100">
      {showBackgroundDecor && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none tech-grid opacity-25 sm:opacity-35 md:opacity-50 z-0"
        />
      )}

      <header className="sticky top-0 z-30 border-b border-gray-200/70 dark:border-white/10 backdrop-blur-md bg-white/85 dark:bg-[#0B0F19]/85">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 font-bold text-base sm:text-lg tracking-tight text-gray-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg px-1 py-0.5"
          >
            <img
              src="/icons/icon-192.png"
              alt="Scribyx Notes logo"
              width={32}
              height={32}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover shadow-xs shrink-0"
            />
            <span className="whitespace-nowrap">Scribyx Notes</span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0"
          >
            {NAV_LINKS.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                      : "text-gray-700 hover:text-gray-950 hover:bg-gray-100/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <Link
              to="/notes"
              className="inline-flex items-center gap-1.5 ml-1 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold whitespace-nowrap shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <span>Open App</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </nav>

          {/* Mobile Menu Trigger */}
          <div className="flex md:hidden items-center shrink-0">
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-gray-700 hover:text-gray-950 hover:bg-gray-100/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Menu size={20} aria-hidden="true" />
                </button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-[min(82vw,300px)] p-0 border-l border-gray-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] text-gray-900 dark:text-slate-100"
              >
                <SheetHeader className="px-5 pt-5 pb-4 border-b border-gray-200/80 dark:border-white/10">
                  <SheetTitle className="flex items-center gap-2.5 text-base font-bold text-gray-900 dark:text-white">
                    <img
                      src="/icons/icon-192.png"
                      alt=""
                      width={28}
                      height={28}
                      className="w-7 h-7 rounded-lg object-cover shadow-xs"
                    />
                    <span>Scribyx Notes</span>
                  </SheetTitle>
                </SheetHeader>

                <nav aria-label="Mobile navigation" className="flex flex-col p-4 gap-1.5">
                  {NAV_LINKS.map((item) => {
                    const isActive = location.pathname === item.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          isActive
                            ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                            : "text-gray-700 hover:text-gray-950 hover:bg-gray-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}

                  <div className="my-2 border-t border-gray-200/80 dark:border-white/10" />

                  <Link
                    to="/notes"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    <span>Open App</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <div className="relative z-20 flex-1 flex flex-col">{children}</div>

      <footer className="relative z-20 border-t border-gray-200/80 dark:border-white/10 bg-white/60 dark:bg-[#0B0F19]/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-8 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-sm text-center sm:text-left">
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
