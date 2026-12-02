import React, { Suspense, lazy } from "react";
import { Routes, Route, BrowserRouter } from "react-router-dom";
import { NetworkProvider } from "./context/NetworkContext";
import Home from "./pages/Home";
import Guide from "./pages/Guide";
import Privacy from "./pages/Privacy";
import NotFound from "./pages/NotFound";

const NotesApp = lazy(() => import("./pages/NotesApp"));

export function AppRoutes({ notesElement = <NotesApp /> }) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-screen w-full bg-gray-50 dark:bg-[#1a1a1a]">
          <div
            aria-label="Loading workspace"
            className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"
          />
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/notes" element={notesElement} />
        <Route path="/guide" element={<Guide />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

function App() {
  return (
    <NetworkProvider>
      <BrowserRouter basename="/">
        <AppRoutes />
      </BrowserRouter>
    </NetworkProvider>
  );
}

export default App;
