import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import { Providers } from "./app/Providers";
import { routes } from "./app/routes";
import { registerServiceWorker } from "./pwa";

const router = createBrowserRouter(routes);
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);
