import { StrictMode } from "react";
import { soundEngine } from './engine/soundEngine';
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Herhangi bir dokunuşta sesi aç (hub'dan gelen dokunuşlar dahil)
window.addEventListener('pointerdown', () => { soundEngine.ensureInit(); }, { passive: true });
