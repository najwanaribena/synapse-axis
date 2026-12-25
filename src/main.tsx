import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ErrorCatch } from "./components/ErrorCatch";
import { Toaster } from "./components/ui/sonner";
import "./index.css";
import { SessionProvider } from "./lib/session";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorCatch page>
      <SessionProvider>
        <App />
        <Toaster position="top-center" offset={64} mobileOffset={{ top: 64 }} />
      </SessionProvider>
    </ErrorCatch>
  </StrictMode>,
);
