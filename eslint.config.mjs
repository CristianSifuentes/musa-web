// Qué se revisa y por qué (D51 de Musa). Un aviso es un error: hace fallar el CI.
// Una regla solo se cambia aquí, con su motivo; una excepción suelta lo lleva en su línea: `-- motivo`.
import eslint from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import angular from 'angular-eslint';
import prettier from 'eslint-config-prettier/flat';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist', '.angular', 'design', 'test-results', 'playwright-report']),
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      angular.configs.tsRecommended,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Todos los formularios son Signal Forms (D53): los clásicos no vuelven.
      'no-restricted-imports': [
        'error',
        { paths: [{ name: '@angular/forms', message: 'Usa @angular/forms/signals (D53).' }] },
      ],
    },
  },
  {
    files: ['src/app/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
  {
    files: ['**/*.mjs'],
    extends: [eslint.configs.recommended],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  prettier, // el formato es de Prettier: aquí se apaga lo que chocaría con él
);
