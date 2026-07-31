import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/Kmp-Repair-Mining-FrontEnd/",
  plugins: [react()],
  test: {
    include: ["src/**/*.test.ts"],
  },
});
