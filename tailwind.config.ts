import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#080b14", panel: "#111827", accent: "#a78bfa" }, boxShadow: { glow: "0 0 40px rgba(139,92,246,.18)" } } },
  plugins: []
};
export default config;