import { defineConfig } from 'vite';

export default defineConfig({
  server:{watch:{ignored:['**/.tooling/**','**/test-results/**']}},
  build:{manifest:true,sourcemap:false,chunkSizeWarningLimit:700}
});
