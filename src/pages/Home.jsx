import React, { useEffect } from "react";
import {
  LockKeyhole,
  FileText,
  WifiOff,
  Mic,
  Search,
  Table2,
  Smartphone,
  ArrowRight,
  BookOpen,
  ChevronDown,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import SeoHead from "../components/SeoHead";
import PublicShell from "../components/PublicShell";
import { HOME_FAQS } from "../lib/seoConfig";

const animationStyles = `
  @keyframes float {
    0% { transform: translateY(0px); }
    50% { transform: translateY(-20px); }
    100% { transform: translateY(0px); }
  }
  @keyframes float-delayed {
    0% { transform: translateY(0px); }
    50% { transform: translateY(-15px); }
    100% { transform: translateY(0px); }
  }
  @keyframes grid-move {
    0% { background-position: 0% 0%; }
    100% { background-position: 40px 40px; }
  }

  .animate-float { animation: float 6s ease-in-out infinite; }
  .animate-float-delayed { animation: float-delayed 5s ease-in-out infinite; animation-delay: 1s; }

  .tech-grid {
    background-image:
      linear-gradient(to right, rgba(37, 99, 235, 0.1) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(37, 99, 235, 0.1) 1px, transparent 1px);
    background-size: 40px 40px;
    transform: perspective(1000px) rotateX(60deg) scale(2);
    transform-origin: top center;
    animation: grid-move 10s linear infinite;
  }

  .geo-accent {
    position: absolute;
    border: 2px solid rgba(59, 130, 246, 0.4);
    box-shadow: 0 0 20px rgba(59, 130, 246, 0.2), inset 0 0 20px rgba(59, 130, 246, 0.1);
    backdrop-filter: blur(2px);
  }

  @media (prefers-reduced-motion: reduce) {
    .animate-float,
    .animate-float-delayed,
    .tech-grid {
      animation: none !important;
    }
  }
`;

const FEATURES = [
  {
    icon: FileText,
    title: "Rich Text Editor & Typography",
    description:
      "Format notes with H1–H4 headings, bold, italic, underline, strikethrough, inline code, bullet and numbered lists, links, 14 font sizes (11px–48px), text colors, and 16 font family options.",
  },
  {
    icon: Table2,
    title: "Resizable Tables & Inline Images",
    description:
      "Insert 3×3 or custom tables with row and column controls, paste screenshots straight from your clipboard, upload images from your device, or embed image URLs.",
  },
  {
    icon: WifiOff,
    title: "Offline-First IndexedDB Storage",
    description:
      "Notes save automatically inside your browser's IndexedDB (via Dexie.js) with localStorage backup and Workbox caching, keeping your workspace usable even without an internet connection.",
  },
  {
    icon: Mic,
    title: "Voice-to-Text Dictation",
    description:
      "Capture thoughts hands-free using built-in browser speech recognition. Review live transcripts and insert spoken text directly at your cursor in supported browsers.",
  },
  {
    icon: Search,
    title: "Fuzzy Search & Command Palette",
    description:
      "Find any note immediately using the Cmd/Ctrl + K Command Palette powered by Fuse.js fuzzy matching, highlight matches inside notes with Cmd/Ctrl + F, and pin priority notes.",
  },
  {
    icon: LockKeyhole,
    title: "Per-Note Password Locking",
    description:
      "Lock sensitive notes behind a password so their content stays hidden behind a lock screen and encoded in local browser storage until you unlock them.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Open the workspace with zero sign-up",
    detail:
      "Visit the Scribyx Notes workspace to start writing immediately in your browser—no account registration or cloud setup required.",
  },
  {
    step: "2",
    title: "Write, structure, and format",
    detail:
      "Add headings, checklists, tables, images, color highlights, or voice-to-text transcripts using the desktop and mobile toolbars.",
  },
  {
    step: "3",
    title: "Organize and find notes fast",
    detail:
      "Pin important notes to the top of the sidebar, press Cmd/Ctrl + K for instant fuzzy search, or switch to fullscreen focus mode with F11.",
  },
  {
    step: "4",
    title: "Keep working offline or install as a PWA",
    detail:
      "Install Scribyx Notes as a desktop or mobile Progressive Web App so your notes remain accessible from your dock or home screen anytime.",
  },
];

function Home() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyPress = (event) => {
      if (event.key !== "Enter") return;
      const target = event.target;
      if (
        target &&
        typeof target.closest === "function" &&
        target.closest(
          'a, button, input, textarea, select, summary, [role="button"]'
        )
      ) {
        return;
      }
      navigate("/notes");
    };
    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [navigate]);

  return (
    <PublicShell showBackgroundDecor>
      <SeoHead routeKey="home" />
      <style>{animationStyles}</style>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          aria-labelledby="hero-heading"
          className="flex flex-col md:flex-row items-center justify-center md:justify-between min-h-[calc(100svh-3.5rem)] sm:min-h-[calc(100svh-4rem)] md:min-h-0 px-4 sm:px-6 md:px-12 pt-6 pb-5 sm:pt-10 sm:pb-8 md:py-24 gap-6 md:gap-16 w-full max-w-7xl mx-auto"
        >
          {/* Left Content */}
          <div className="my-auto md:my-0 py-4 md:py-0 w-full max-w-xl text-center md:text-left min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 sm:py-1.5 mb-4 sm:mb-6 md:mb-7 text-[11px] sm:text-xs font-semibold rounded-full border whitespace-nowrap max-w-full text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-300 dark:bg-blue-900/30 dark:border-blue-700">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-blue-600 rounded-full animate-pulse shrink-0" />
              <span className="truncate">Version · 5.0 · Offline-First PWA</span>
            </div>

            <h1
              id="hero-heading"
              className="text-[1.875rem] leading-[1.16] sm:text-5xl md:text-6xl font-extrabold sm:leading-tight mb-3.5 sm:mb-5 md:mb-6 tracking-tight text-balance text-gray-900 dark:text-white"
            >
              Scribyx Notes
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-700 to-cyan-600 dark:from-blue-400 dark:to-cyan-400">
                Think, Write &amp; Execute.
              </span>
            </h1>

            <p className="text-[0.95rem] sm:text-base md:text-lg mb-6 sm:mb-8 leading-relaxed max-w-md sm:max-w-lg md:max-w-xl mx-auto md:mx-0 text-gray-600 dark:text-slate-300">
              A fast, offline-first online notes workspace to write rich text,
              build tables, dictate by voice, search instantly, and lock private
              notes locally in your browser—with no sign-up required.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center md:justify-start w-full max-w-sm sm:max-w-none mx-auto md:mx-0 gap-2.5 sm:gap-4">
              <Link
                to="/notes"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3 sm:py-3.5 md:py-4 text-sm sm:text-base bg-blue-700 hover:bg-blue-800 text-white rounded-xl font-semibold shadow-md shadow-blue-700/30 hover:shadow-blue-700/50 transition-all transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
              >
                <span>Start Writing Notes</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>

              <Link
                to="/guide"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 sm:py-3.5 md:py-4 text-sm sm:text-base rounded-xl font-semibold border border-gray-300 bg-white/80 hover:bg-white text-gray-800 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <BookOpen size={17} aria-hidden="true" />
                <span>Features &amp; Guide</span>
              </Link>
            </div>
          </div>

          <a
            href="#what-is-scribyx"
            aria-label="Scroll down to learn more about Scribyx Notes"
            className="md:hidden inline-flex flex-col items-center gap-0.5 pt-1 text-[11px] font-medium tracking-wide text-gray-500 hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg px-3 py-1"
          >
            <span>Scroll to explore</span>
            <ChevronDown size={15} aria-hidden="true" className="opacity-75" />
          </a>

          {/* Right Showcase Card (Decorative visual preview) */}
          <div
            aria-hidden="true"
            className="relative w-full max-w-lg h-[420px] hidden md:flex items-center justify-center md:translate-x-4 lg:translate-x-10"
          >
            <div className="geo-accent w-32 h-32 top-8 -right-8 rotate-12 animate-float-delayed opacity-60" />
            <div className="geo-accent w-24 h-24 bottom-8 -left-8 -rotate-12 animate-float opacity-60" />
            <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-blue-500/10 rounded-full filter blur-3xl -translate-x-1/2 -translate-y-1/2" />

            <div className="relative w-full md:w-[420px] backdrop-blur-xl rounded-2xl border shadow-2xl p-6 animate-float z-30 bg-white/85 border-white/70 dark:bg-[#0F172A]/80 dark:border-white/10">
              <div className="flex items-center justify-between mb-6 border-b pb-4 border-gray-100 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-red-500" />
                  <span className="w-3 h-3 rounded-full bg-yellow-400" />
                  <span className="w-3 h-3 rounded-full bg-green-500" />
                </div>
                <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
                  NOTE: DAILY_THOUGHTS
                </div>
              </div>

              <div className="space-y-5">
                <div className="flex justify-between items-center">
                  <div className="h-5 rounded-sm w-1/3 bg-gray-800/10 dark:bg-white/10" />
                  <div className="px-2 py-1 rounded-sm text-xs font-mono bg-blue-100 text-blue-800 border border-blue-300 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30">
                    STATUS: Saved Locally
                  </div>
                </div>
                <div className="h-3 rounded-sm w-full bg-gray-200 dark:bg-white/10" />
                <div className="h-3 rounded-sm w-5/6 bg-gray-200 dark:bg-white/10" />

                <div className="mt-4 rounded-md p-4 font-mono text-xs shadow-inner bg-gray-900 text-green-400 dark:bg-black/60 dark:text-emerald-400 dark:border dark:border-white/10">
                  <p>• Morning thoughts</p>
                  <p className="ml-4">1. Goals for today</p>
                  <p className="ml-4">2. Tasks to complete</p>
                  <p className="ml-4 text-gray-400">// Offline ready</p>
                </div>
              </div>

              <div className="absolute -right-8 top-16 backdrop-blur-md border p-2 rounded-lg shadow-xl animate-float-delayed z-40 bg-white/90 border-gray-200 dark:bg-[#0F172A]/90 dark:border-white/10">
                <div className="bg-gradient-to-tr from-green-500 to-emerald-600 p-2 rounded-sm shadow-inner">
                  <LockKeyhole className="w-6 h-6 text-white" strokeWidth={2} />
                </div>
              </div>

              <div
                className="absolute -left-8 bottom-16 backdrop-blur-md border p-2 rounded-lg shadow-xl animate-float z-40 bg-white/90 border-gray-200 dark:bg-[#0F172A]/90 dark:border-white/10"
                style={{ animationDelay: "1.5s" }}
              >
                <div className="bg-gradient-to-tr from-blue-600 to-indigo-600 p-2 rounded-sm shadow-inner">
                  <svg
                    className="w-6 h-6 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Direct Definition Block (GEO & AEO) */}
        <section
          id="what-is-scribyx"
          aria-labelledby="what-is-heading"
          className="scroll-mt-16 max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-6 sm:py-9 md:py-10"
        >
          <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 backdrop-blur-sm p-5 sm:p-8 md:p-10 shadow-sm">
            <h2
              id="what-is-heading"
              className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-2.5 sm:mb-4"
            >
              What is Scribyx Notes?
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-gray-700 dark:text-slate-300 max-w-4xl">
              <strong>Scribyx Notes</strong> is a free, browser-based rich text
              note-taking web application and Progressive Web App (PWA) designed
              for speed and local privacy. Built on TipTap, Dexie.js (IndexedDB),
              and Workbox offline caching, it lets you write formatted notes,
              insert resizable tables and images, dictate using voice-to-text,
              search across notes with fuzzy matching, and lock individual notes
              with a password—all saved directly on your device without creating
              an account.
            </p>
          </div>
        </section>

        {/* Core Capabilities Grid */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-7 sm:py-10 md:py-12"
        >
          <div className="max-w-2xl mb-6 sm:mb-10">
            <h2
              id="features-heading"
              className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-2 sm:mb-3"
            >
              Core Capabilities for Focused Note-Taking
            </h2>
            <p className="text-sm sm:text-base text-gray-600 dark:text-slate-300">
              Everything inside the workspace runs cleanly across desktop,
              tablet, and mobile browsers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 md:gap-6">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-4 sm:p-6 shadow-xs flex flex-col gap-2.5 sm:gap-3 min-w-0"
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <Icon size={19} aria-hidden="true" />
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-gray-600 dark:text-slate-300">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Step-by-Step How It Works (AEO) */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-7 sm:py-10 md:py-12"
        >
          <div className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-5 sm:p-8 md:p-10 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-8">
              <div>
                <h2
                  id="how-heading"
                  className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-1.5 sm:mb-2"
                >
                  How does Scribyx Notes work?
                </h2>
                <p className="text-sm sm:text-base text-gray-600 dark:text-slate-300">
                  Start capturing notes in seconds—no login wall or setup steps.
                </p>
              </div>
              <Link
                to="/guide"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0"
              >
                <span>View full User Guide &amp; Shortcuts</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5 md:gap-6">
              {WORKFLOW_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="flex gap-3 sm:gap-4 rounded-xl border border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03] p-4 sm:p-5 min-w-0"
                >
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center shrink-0">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white mb-1">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-gray-600 dark:text-slate-300">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Frequently Asked Questions (AEO + FAQPage Schema) */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-7 sm:py-10 md:py-12 pb-12 sm:pb-16 md:pb-20"
        >
          <div className="max-w-3xl mb-5 sm:mb-8">
            <h2
              id="faq-heading"
              className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight text-gray-900 dark:text-white mb-2 sm:mb-3"
            >
              Frequently Asked Questions
            </h2>
            <p className="text-sm sm:text-base text-gray-600 dark:text-slate-300">
              Clear answers about offline storage, password locking, voice
              dictation, and PWA installation. For deeper details, see our{" "}
              <Link
                to="/privacy"
                className="text-blue-700 dark:text-blue-400 font-medium underline underline-offset-2"
              >
                Privacy &amp; Local Storage policy
              </Link>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-5 md:gap-6">
            {HOME_FAQS.map((faq) => (
              <article
                key={faq.question}
                className="rounded-2xl border border-gray-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0F172A]/70 p-4 sm:p-6 shadow-xs min-w-0"
              >
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-1.5 sm:mb-2">
                  {faq.question}
                </h3>
                <p className="text-sm leading-relaxed text-gray-600 dark:text-slate-300">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-7 sm:mt-10 rounded-2xl bg-blue-700 dark:bg-blue-900/50 border border-blue-600/30 p-5 sm:p-8 text-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 sm:gap-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 sm:gap-4 min-w-0">
              <div className="p-2.5 sm:p-3 rounded-xl bg-white/15 shrink-0">
                <Smartphone size={22} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-xl font-bold mb-1">
                  Ready to capture your next idea?
                </h3>
                <p className="text-sm text-blue-100">
                  Launch the workspace in your browser or install it as an
                  offline-ready PWA.
                </p>
              </div>
            </div>
            <Link
              to="/notes"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 sm:py-3.5 rounded-xl bg-white text-blue-800 hover:bg-blue-50 font-semibold text-sm transition-colors shrink-0"
            >
              <span>Open Scribyx Notes</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}

export default Home;
