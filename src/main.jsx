import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import ErrorBoundary from "./ErrorBoundary";
import { ProgressProvider } from "./context/ProgressContext.jsx";
import { MathJaxContext } from "better-react-mathjax";

// ---------------------------------------
// DEV helper: persist ?devBypassLimits=1
// so localhost:5173/ works without query
// ---------------------------------------
try {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get("devBypassLimits") === "1") {
    localStorage.setItem("devBypassLimits", "1");
  }
} catch {}

const mathJaxConfig = {
  loader: { load: ["input/mml", "output/chtml"] }, // MathML -> HTML
};

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("No #root element found in index.html");

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ProgressProvider>
        <MathJaxContext config={mathJaxConfig}>
          <App />
        </MathJaxContext>
      </ProgressProvider>
    </ErrorBoundary>
  </React.StrictMode>
);








