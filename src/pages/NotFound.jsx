import React from "react";
import { Link, useLocation } from "react-router-dom";
import SeoHead from "../components/SeoHead";
import PublicShell from "../components/PublicShell";

const NotFound = () => {
  const location = useLocation();

  return (
    <PublicShell>
      <SeoHead routeKey="notFound" />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-sm text-gray-600 dark:text-slate-400 mb-6 px-4">
          Requested path:{" "}
          <span className="text-blue-700 dark:text-blue-400 font-medium break-all">
            {location.pathname}
          </span>
        </p>
        <h1 className="text-8xl sm:text-9xl font-extrabold text-gray-900 dark:text-white tracking-tight">
          404
        </h1>
        <h2 className="text-2xl sm:text-3xl font-semibold mt-4 text-gray-800 dark:text-slate-100">
          Page Not Found
        </h2>
        <p className="text-gray-600 dark:text-slate-300 mt-2 mb-8 max-w-md">
          The page you are looking for does not exist or has moved. Return home
          or open your notes workspace directly.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="bg-blue-700 hover:bg-blue-800 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            Go Back Home
          </Link>
          <Link
            to="/notes"
            className="border border-gray-300 dark:border-white/15 bg-white/80 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 text-gray-900 dark:text-white font-semibold px-6 py-3 rounded-xl transition-colors"
          >
            Open Notes Workspace
          </Link>
        </div>
      </main>
    </PublicShell>
  );
};

export default NotFound;
