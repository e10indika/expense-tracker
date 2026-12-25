import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath, URL } from 'node:url';

const THEME_COLOR = '#4F46E5';
const BACKGROUND_COLOR = '#F4F6FB';

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const base = command === 'build' ? (process.env.VITE_BASE_PATH ?? '/expense-tracker/') : '/';

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        pwaAssets: {
          image: 'public/logo.svg',
          preset: 'minimal-2023',
        },
        manifest: {
          name: 'Expense Tracker',
          short_name: 'Expenses',
          description: 'Personal expense tracker for logging spending and tracking budgets.',
          theme_color: THEME_COLOR,
          background_color: BACKGROUND_COLOR,
          display: 'standalone',
          orientation: 'portrait',
          categories: ['finance', 'productivity'],
          lang: 'en',
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          navigateFallback: `${base}index.html`,
        },
        devOptions: { enabled: false },
      }),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (
              /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(
                id,
              )
            )
              return 'vendor-react';
            if (/[\\/]node_modules[\\/]@mui[\\/]x-date-pickers[\\/]/.test(id))
              return 'vendor-mui-x';
            if (/[\\/]node_modules[\\/]@mui[\\/]icons-material[\\/]/.test(id))
              return 'vendor-mui-icons';
            if (/[\\/]node_modules[\\/](@mui|@emotion)[\\/]/.test(id)) return 'vendor-mui';
            if (
              /[\\/]node_modules[\\/](recharts|recharts-scale|react-smooth|victory-vendor|d3-[^\\/]+|internmap|decimal\.js-light)[\\/]/.test(
                id,
              )
            )
              return 'vendor-charts';
            if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) return 'vendor-query-table';
            if (
              /[\\/]node_modules[\\/](dexie|dexie-react-hooks|date-fns|zod|react-hook-form|@hookform|react-icons)[\\/]/.test(
                id,
              )
            )
              return 'vendor-utils';
            return 'vendor';
          },
        },
      },
    },
  };
});
