import { isPrivatePortalPath } from "./lib/partner-portal-fragment";
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

if (import.meta.env.DEV && !isPrivatePortalPath(window.location.pathname) && !/^\/venue\/[^/]+\/sellers(?:\/|$)/.test(window.location.pathname)) {
  const integration = document.createElement("script");
  integration.type = "module";
  integration.src = "https://cdn.gpteng.co/gptengineer.js";
  document.body.appendChild(integration);
}

createRoot(document.getElementById("root")!).render(<App />);
