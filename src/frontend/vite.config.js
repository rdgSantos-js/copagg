// ------------------------------------------------------------------------------------------
// Configura o Vite e encaminha as chamadas da API local para o servidor backend.
// ------------------------------------------------------------------------------------------

import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendPort = env.PORT || "3000";

  return {
    server: {
      proxy: {
        "/api/team-logos": {
          target: `http://127.0.0.1:${backendPort}`,
          changeOrigin: true,
        },
        "/api/country-flags": {
          target: `http://127.0.0.1:${backendPort}`,
          changeOrigin: true,
        },
        "/api/match-syncs": {
          target: `http://127.0.0.1:${backendPort}`,
          changeOrigin: true,
        },
        "^/api/(csgo|valorant)(/|$)": {
          target: `http://127.0.0.1:${backendPort}`,
          changeOrigin: true,
        },
        "/videogames": {
          target: `http://127.0.0.1:${backendPort}`,
          changeOrigin: true,
        },
      },
    },
  };
});
