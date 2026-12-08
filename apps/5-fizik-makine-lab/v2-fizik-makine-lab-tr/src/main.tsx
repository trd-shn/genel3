import { StrictMode } from "react";
import { audio } from './engine/audio';
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Herhangi bir dokunuşta sesi aç (hub'dan gelen dokunuşlar dahil)
window.addEventListener('pointerdown', () => { audio.ensure(); }, { passive: true });
