import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // 相对路径：GitHub Pages 上挂在 /jade-stone-game/ 子路径下也能直接打开，
  // 换仓库名或绑自定义域名都不用改配置
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
    // 玉石绘制代码体积大是正常的，不用警告刷屏
    chunkSizeWarningLimit: 1600,
  },
});
