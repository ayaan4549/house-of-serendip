import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

// Standard TanStack Start SSR on Node.js, independent of Lovable and Cloudflare.
export default defineConfig({
  plugins: [
    tailwindcss(),
    tanstackStart({ server: { entry: "server" } }),
    nitro({
      preset: "node-server",
      routeRules: {
        "/assets/**": { headers: { "Cache-Control": "public, max-age=31536000, immutable", "X-Robots-Tag": "noindex" } },
        "/**": {
          headers: {
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "X-Frame-Options": "DENY",
          },
        },
      },
    }),
    react(),
  ],
  resolve: { tsconfigPaths: true, dedupe: ["react", "react-dom"] },
});
