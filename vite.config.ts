import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/seismic-extraction-detector/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
