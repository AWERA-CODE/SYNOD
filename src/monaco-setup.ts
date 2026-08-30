import loader from '@monaco-editor/loader';

// Use CDN-hosted Monaco to avoid Vite worker bundling issues
loader.config({
  paths: {
    vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs',
  },
});

export { loader };
