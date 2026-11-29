const { defineConfig, loadEnv } = require('vite');

module.exports = ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return defineConfig({
    esbuild: {
      jsx: 'automatic',
    },
    server: {
      proxy: {
        '/api': {
          target: env.BACKEND_URL || 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  });
};
