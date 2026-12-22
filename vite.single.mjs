// 单文件构建：把 JS、CSS、字体、缩略图全部内联进一个 HTML。
// 用法：npx vite build --config vite.single.mjs
export default {
  base: './',
  esbuild: { jsx: 'automatic' },
  build: {
    target: 'es2020',
    outDir: 'dist-single',
    emptyOutDir: false,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        manualChunks: undefined,
      },
    },
  },
};
