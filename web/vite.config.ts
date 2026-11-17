import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En développement, l'API et le WebSocket /live sont relayés vers le serveur Node
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/live': { target: 'ws://localhost:3000', ws: true },
    },
  },
});
