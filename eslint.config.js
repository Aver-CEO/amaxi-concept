import { defineConfig, globalIgnores } from 'eslint/config'
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default defineConfig([
  // public/draco — готовый декодер Draco из three.js (сторонний минифицированный код, не правим);
  // assets-src — исходники 3D и кадры рендера (не код сайта)
  globalIgnores(['**/dist/**', '**/node_modules/**', '**/coverage/**', 'apps/web/public/draco/**', 'assets-src/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['packages/domain/**/*.ts'],
    languageOptions: { globals: {} }, // доменный пакет не должен зависеть от браузера или Node
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/api/**/*.{ts,mjs}', 'packages/demo-data/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['*.config.{js,ts}', 'apps/*/*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
])
