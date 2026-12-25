import { isPrivatePortalPath } from "./lib/partner-portal-fragment";
import { createRoot } from 'react-dom/client'
import McpConsent from './pages/McpConsent'
import './index.css'

if (import.meta.env.DEV && !isPrivatePortalPath(window.location.pathname) && !/^\/venue\/[^/]+\/sellers(?:\/|$)/.test(window.location.pathname)) {
  const integration = document.createElement("script");
  integration.type = "module";
  integration.src = "https://cdn.gpteng.co/gptengineer.js";
  document.body.appendChild(integration);
}

// Isolated consent preview. Never bootstrap the business dashboard in this build.
const root = createRoot(document.getElementById("root")!);
const previewApi = "https://art56-server-v3-git-mcp-policy-state-igorlabakis-projects.vercel.app";
root.render(window.location.pathname === "/mcp/consent" &&
  import.meta.env.VITE_API_URL === previewApi ? <McpConsent /> : <p>Prévia de consentimento do EventHub.</p>);
