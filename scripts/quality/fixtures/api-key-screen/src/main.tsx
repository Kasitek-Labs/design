import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@kasitek-labs/design/styles.css";
import { ApiKeyScreen } from "./ApiKeyScreen";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ApiKeyScreen />
  </StrictMode>,
);
