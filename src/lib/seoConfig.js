export const SITE_URL = "https://scribyx-notes.vercel.app";
export const SITE_NAME = "Scribyx Notes";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`;
export const LOGO_URL = `${SITE_URL}/icons/icon-512.png`;

export const CREATOR_SCHEMA = {
  "@type": "Person",
  name: "Anil Sai Nunna",
  url: "https://anilsai-portfolio.vercel.app",
};

export const ORGANIZATION_SCHEMA = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: {
    "@type": "ImageObject",
    url: LOGO_URL,
    width: 512,
    height: 512,
  },
  founder: CREATOR_SCHEMA,
  sameAs: [
    "https://github.com/Anil-sai0418/online-notes",
    "https://anilsai-portfolio.vercel.app",
  ],
};

export const WEBSITE_SCHEMA = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  alternateName: "SCRIBYX",
  url: `${SITE_URL}/`,
  description:
    "Free offline-first online notes workspace with rich text formatting, tables, voice dictation, instant search, and local password locking.",
  inLanguage: "en",
  publisher: { "@id": `${SITE_URL}/#organization` },
};

export const WEB_APP_SCHEMA = {
  "@type": "WebApplication",
  "@id": `${SITE_URL}/#app`,
  name: SITE_NAME,
  url: `${SITE_URL}/notes`,
  applicationCategory: "ProductivityApplication",
  operatingSystem: "Web, Windows, macOS, Linux, iOS, Android",
  browserRequirements:
    "Requires JavaScript and a modern browser supporting IndexedDB.",
  isAccessibleForFree: true,
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  author: CREATOR_SCHEMA,
  publisher: { "@id": `${SITE_URL}/#organization` },
  featureList: [
    "Rich text formatting with headings (H1-H4), bold, italic, underline, strikethrough, inline code, lists, and links",
    "Customizable font families, font sizes (11px-48px), and text colors",
    "Resizable tables with row and column controls",
    "Inline image embedding and pasted image gallery",
    "Voice-to-text speech dictation via Web Speech API",
    "Instant fuzzy search across notes and Command Palette (Cmd/Ctrl+K)",
    "In-note text match highlighting (Cmd/Ctrl+F)",
    "Client-side password locking for individual notes",
    "Offline-first IndexedDB storage and installable Progressive Web App (PWA)",
    "Dark and light themes with fullscreen focus mode",
  ],
  screenshot: DEFAULT_OG_IMAGE,
};

export const HOME_FAQS = [
  {
    question: "What is Scribyx Notes?",
    answer:
      "Scribyx Notes is a free, offline-first online notes web application and Progressive Web App (PWA). It gives you a distraction-free rich text workspace directly in your browser with headings, tables, images, voice-to-text dictation, fuzzy search, and optional per-note password locking without requiring an account.",
  },
  {
    question: "Does Scribyx Notes work offline without an internet connection?",
    answer:
      "Yes. After your first visit, Scribyx Notes caches the application shell using a Workbox service worker and saves your notes locally in browser IndexedDB (via Dexie.js) with a localStorage backup, so you can create, edit, and search notes even when offline.",
  },
  {
    question: "Where are my notes stored and do I need to create an account?",
    answer:
      "No account or sign-up is required. All notes, images, and preferences stay locally on your device inside your browser's IndexedDB and localStorage. Because data is stored on your device rather than a remote server, clearing browser site data will remove locally saved notes.",
  },
  {
    question: "How does password locking work in Scribyx Notes?",
    answer:
      "You can lock any note from the More Options menu using Set Password (minimum 4 characters). Locked note content is hidden behind a lock screen and encoded in local browser storage until you enter your password to unlock it.",
  },
  {
    question: "How do I use voice-to-text dictation in my notes?",
    answer:
      "Open the Notes workspace, click the microphone icon in the toolbar, allow microphone permission when prompted by your browser, and speak. Scribyx Notes transcribes speech using the browser's Web Speech API and lets you insert the transcript directly at your cursor position.",
  },
  {
    question: "Can I install Scribyx Notes as an app on desktop or mobile?",
    answer:
      "Yes. Scribyx Notes is an installable Progressive Web App (PWA). In Chromium desktop or Android browsers, use the browser address bar install icon or the Download App option in the More Options menu. On iOS Safari, tap Share and choose Add to Home Screen.",
  },
];

export const ROUTE_SEO = {
  home: {
    path: "/",
    canonical: `${SITE_URL}/`,
    title: "Scribyx Notes — Free Offline-First Online Notes & Rich Text Workspace",
    description:
      "Write, format, and organize notes directly in your browser with Scribyx Notes. Free offline-first PWA with rich text, tables, voice-to-text, fuzzy search, and local password lock.",
    robots: "index, follow",
    ogType: "website",
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: "Scribyx Notes offline-first rich text workspace preview",
    schemas: [
      ORGANIZATION_SCHEMA,
      WEBSITE_SCHEMA,
      WEB_APP_SCHEMA,
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        url: `${SITE_URL}/`,
        name: "Scribyx Notes — Free Offline-First Online Notes & Rich Text Workspace",
        description:
          "Write, format, and organize notes directly in your browser with Scribyx Notes. Free offline-first PWA with rich text, tables, voice-to-text, fuzzy search, and local password lock.",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#app` },
        inLanguage: "en",
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        mainEntity: HOME_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.answer,
          },
        })),
      },
    ],
  },
  notes: {
    path: "/notes",
    canonical: `${SITE_URL}/notes`,
    title: "Workspace — Scribyx Notes Rich Text & Offline Notes Editor",
    description:
      "Open the Scribyx Notes workspace to write rich text notes, insert tables and images, dictate with voice-to-text, search instantly with Cmd/Ctrl+K, and lock private notes locally.",
    robots: "index, follow",
    ogType: "website",
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: "Scribyx Notes interactive rich text editor workspace",
    schemas: [
      ORGANIZATION_SCHEMA,
      WEB_APP_SCHEMA,
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/notes#webpage`,
        url: `${SITE_URL}/notes`,
        name: "Workspace — Scribyx Notes Rich Text & Offline Notes Editor",
        description:
          "Interactive offline-first rich text notes editor with tables, voice dictation, fuzzy search, and password protection.",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#app` },
        inLanguage: "en",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Notes Workspace",
            item: `${SITE_URL}/notes`,
          },
        ],
      },
    ],
  },
  guide: {
    path: "/guide",
    canonical: `${SITE_URL}/guide`,
    title: "User Guide & Keyboard Shortcuts — Scribyx Notes",
    description:
      "Learn how to use Scribyx Notes: keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+F, F11), rich text and table formatting, voice-to-text dictation, password locking, and PWA installation.",
    robots: "index, follow",
    ogType: "article",
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: "Scribyx Notes user guide and keyboard shortcuts documentation",
    schemas: [
      ORGANIZATION_SCHEMA,
      {
        "@type": "TechArticle",
        "@id": `${SITE_URL}/guide#article`,
        headline: "Scribyx Notes User Guide & Keyboard Shortcuts",
        description:
          "Complete guide to writing, formatting tables, using voice dictation, locking notes, and installing Scribyx Notes offline.",
        url: `${SITE_URL}/guide`,
        mainEntityOfPage: `${SITE_URL}/guide`,
        datePublished: "2026-12-02",
        dateModified: "2026-12-02",
        author: CREATOR_SCHEMA,
        publisher: { "@id": `${SITE_URL}/#organization` },
        image: DEFAULT_OG_IMAGE,
        inLanguage: "en",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "User Guide",
            item: `${SITE_URL}/guide`,
          },
        ],
      },
    ],
  },
  privacy: {
    path: "/privacy",
    canonical: `${SITE_URL}/privacy`,
    title: "Privacy & Local Storage Policy — Scribyx Notes",
    description:
      "Understand how Scribyx Notes handles your data: local-first IndexedDB storage, browser-only note password locking, zero mandatory accounts, and on-demand microphone access.",
    robots: "index, follow",
    ogType: "website",
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: "Scribyx Notes privacy and local storage documentation",
    schemas: [
      ORGANIZATION_SCHEMA,
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/privacy#webpage`,
        url: `${SITE_URL}/privacy`,
        name: "Privacy & Local Storage Policy — Scribyx Notes",
        description:
          "Transparent breakdown of local browser storage, password locking behavior, and microphone permissions in Scribyx Notes.",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        inLanguage: "en",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Privacy & Local Storage",
            item: `${SITE_URL}/privacy`,
          },
        ],
      },
    ],
  },
  notFound: {
    path: "/404",
    canonical: null,
    title: "404 — Page Not Found | Scribyx Notes",
    description: "The requested page could not be found on Scribyx Notes.",
    robots: "noindex, nofollow",
    ogType: "website",
    ogImage: DEFAULT_OG_IMAGE,
    ogImageAlt: "Scribyx Notes",
    schemas: [],
  },
};

export function buildJsonLdGraph(schemas = []) {
  if (!schemas || schemas.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@graph": schemas,
  };
}
