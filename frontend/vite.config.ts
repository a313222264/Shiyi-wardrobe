import { defineConfig, type Plugin } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';

function fixUniChunkNames(): Plugin {
  return {
    name: 'fix-uni-chunk-names',
    enforce: 'post',
    outputOptions(options) {
      const origChunk = options.chunkFileNames;
      options.chunkFileNames = (chunkInfo) => {
        const raw = typeof origChunk === 'function' ? origChunk(chunkInfo) : (origChunk ?? 'assets/[name]-[hash].js');
        const slash = raw.lastIndexOf('/');
        const dir = slash >= 0 ? raw.slice(0, slash + 1) : '';
        const base = slash >= 0 ? raw.slice(slash + 1) : raw;
        const cleanBase = base.replace(/^[./-]+/, 'v-');
        return `${dir}${cleanBase}`;
      };
      return options;
    }
  };
}

export default defineConfig({
  plugins: [uni(), fixUniChunkNames()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3101',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://127.0.0.1:3101',
        changeOrigin: true
      }
    }
  }
});
