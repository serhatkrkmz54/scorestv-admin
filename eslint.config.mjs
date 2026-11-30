import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next 16 kendi düz (flat) yapılandırmasını veriyor; eski
// FlatCompat sarmalı onu eslintrc gibi okumaya çalışıp eklenti nesnesini
// JSON'a çevirirken çöküyordu ("Converting circular structure to JSON").
// teleskor-web'deki yapılandırmanın aynısı.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
