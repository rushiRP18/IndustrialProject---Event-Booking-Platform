// import { defineConfig } from 'vite';
//    import react from '@vitejs/plugin-react';

//    export default defineConfig({
//      plugins: [react()],
//      server: {
//        proxy: {
//          '/api': 'http://localhost:5000' // Proxy API calls to backend
//        }
//      }
//    });

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ["de686bd01035.ngrok-free.app"],   // ✅ Add your ngrok domain here
    proxy: {
      '/api': {
        target: 'https://de686bd01035.ngrok-free.app',  // your ngrok URL
        changeOrigin: true,
        secure: false
      }
    }
  }
});
