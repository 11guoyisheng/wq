import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import fs from "fs";
import { resolve } from "path";

const httpsEnabled = process.env.VITE_DEV_HTTPS === "true";
const httpsKey = process.env.VITE_DEV_HTTPS_KEY;
const httpsCert = process.env.VITE_DEV_HTTPS_CERT;
const backendTarget = process.env.VITE_DEV_PROXY_TARGET || "http://localhost:8080";

function devHttpsOptions() {
  if (!httpsEnabled) {
    return false;
  }
  if (httpsKey && httpsCert) {
    return {
      key: fs.readFileSync(resolve(__dirname, httpsKey)),
      cert: fs.readFileSync(resolve(__dirname, httpsCert))
    };
  }
  throw new Error("VITE_DEV_HTTPS=true requires VITE_DEV_HTTPS_KEY and VITE_DEV_HTTPS_CERT.");
}

export default defineConfig({
  plugins: [vue()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        login: resolve(__dirname, "login.html")
      }
    }
  },
  server: {
    host: "0.0.0.0", // Allow LAN/NATAPP access.
    allowedHosts: [
      ".natappfree.cc"
    ],
    port: Number(process.env.VITE_DEV_PORT || 5173),
    strictPort: true,
    https: devHttpsOptions(),
    proxy: {
      "/api": {
        target: backendTarget,
        changeOrigin: true,
        secure: process.env.VITE_DEV_PROXY_SECURE === "true"
      },
      "/ws": {
        target: backendTarget,
        changeOrigin: true,
        secure: process.env.VITE_DEV_PROXY_SECURE === "true",
        ws: true
      }
    }
  },
  preview: {
    host: "0.0.0.0",
    port: Number(process.env.VITE_PREVIEW_PORT || 4173),
    strictPort: true,
    https: devHttpsOptions()
  }
});
