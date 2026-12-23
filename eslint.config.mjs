import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "no-unused-vars": "off", // Disable the base rule as it can conflict with TypeScript
      // React Compiler-era rules from eslint-plugin-react-hooks v7 (bundled by
      // Next 16). purity and immutability are enforced (the codebase is clean).
      // set-state-in-effect stays a warning: the remaining hits are all
      // legitimate "fetch data on mount" effects whose full removal needs a
      // data-fetching-layer change, not a hooks tweak.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // The browser extension: plain scripts that share one global scope, in the
  // order manifest.json lists them. Its own names are listed here because
  // no-undef looks at one file at a time.
  {
    files: ["extension/*.js"],
    languageOptions: {
      sourceType: "script",
      parserOptions: { sourceType: "script" },
      globals: Object.fromEntries(
        [
          "AbortController", "AbortSignal", "Event", "MutationObserver", "NodeFilter",
          "URL", "document", "fetch", "location", "module", "setInterval", "window",
          "CENA_ORIGIN", "PANEL_ID", "PANEL_TEXT", "createMatcher", "createPanel",
          "findRtpPlayer", "readRtpPage", "watchRtpCaptions",
        ].map((name) => [name, "readonly"])
      ),
    },
    rules: {
      "no-undef": "error",
      "@typescript-eslint/no-unused-vars": ["warn", { vars: "local" }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
