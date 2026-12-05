import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";


// Theme rules agents hit repeatedly; lint reports them before the slow test suite runs.
const ACCENT_FILL = /(?<!hover:)bg-\[var\(--editor-accent\)\](?!\/)/;
const THEME_CLASS_RULES = [
  [(s) => ACCENT_FILL.test(s) && /\btext-white\b/.test(s), "Text on an --editor-accent fill uses text-[var(--editor-accent-ink)], not text-white."],
  [(s) => /\b(bg|text|border|ring)-(emerald|green|rose|red|amber|orange|yellow|sky|blue|violet|gray|slate|zinc|neutral)-\d{2,3}\b/.test(s), "Use theme tokens (text-danger, bg-success/10, var(--editor-*)) instead of the Tailwind palette."],
  [(s) => /\bbg-white\b/.test(s), "Use a surface token (bg-[var(--editor-panel)]) instead of bg-white."],
];
const themeClasses = {
  meta: { type: "problem", schema: [] },
  create(context) {
    const check = (node, value) => {
      for (const [bad, message] of THEME_CLASS_RULES) if (bad(value)) context.report({ node, message });
    };
    return {
      Literal(node) { if (typeof node.value === "string") check(node, node.value); },
      TemplateElement(node) { check(node, node.value.cooked ?? ""); },
    };
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["app/**/*.tsx", "components/**/*.tsx", "lib/**/*.tsx"],
    plugins: { blogman: { rules: { "theme-classes": themeClasses } } },
    rules: { "blogman/theme-classes": "error" },
  },
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-compiler/react-compiler": "off",
      "react-hooks/refs": "off",
      "react-hooks/purity": "off",
      "react-hooks/immutability": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Build artifacts:
    ".open-next/**",
    ".wrangler/**",
    "worker-configuration.d.ts",
    // Companion tools in /ecosystem ship vendored or generated files that
    // should be linted within their own package context instead of the app root.
    "ecosystem/chrome-clipper/lib/**",
    "ecosystem/obsidian-publisher/main.js",
  ]),
]);

export default eslintConfig;
