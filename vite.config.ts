import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import path from 'node:path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // y-monaco imports monaco-editor/esm/vs/editor/editor.api.js which isn't in
      // monaco-editor's exports map. Alias it to the actual file.
      'monaco-editor/esm/vs/editor/editor.api.js': path.resolve(
        __dirname,
        'node_modules/monaco-editor/esm/vs/editor/editor.api.js',
      ),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
    include: ['yjs', 'y-monaco', 'nanoid'],
  },
});
