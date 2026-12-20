import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';
import path from 'node:path';

function copyNamedPortableHtml(): Plugin {
  return {
    name: 'copy-named-portable-html',
    closeBundle() {
      const outDir = path.resolve(__dirname, 'dist-portable');
      const src = path.join(outDir, 'index.html');
      const dst = path.join(outDir, 'EIT-Electrical-Calc.html');
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, dst);
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile(), copyNamedPortableHtml()],
  build: {
    outDir: 'dist-portable',
    emptyOutDir: true,
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
  },
});
