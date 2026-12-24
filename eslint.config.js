import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/', 'saves/', 'android/'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { parserOptions: { projectService: true } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // one step at a time
      curly: 'error',
      'max-params': ['error', 7],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
      'max-statements-per-line': 'error',
      'max-depth': ['error', 4],
      complexity: ['error', 16],
      'no-nested-ternary': 'error',
      'no-sequences': 'error',
      'no-multi-assign': 'error',
      'one-var': ['error', 'never'],

      // names that say what they are; x, y and z are positions
      'id-length': [
        'error',
        { min: 2, properties: 'never', exceptions: ['x', 'y', 'z', '_', 'T'] },
      ],
      camelcase: 'error',

      // no surprises
      eqeqeq: 'error',
      'no-bitwise': 'error',
      'no-implicit-coercion': 'error',
      'no-param-reassign': 'error',
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',
      'prefer-template': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],

      // fine here, where the type cannot know that something always exists
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    files: ['test/**'],
    rules: {
      'max-lines-per-function': 'off',
      // describe() and test() return promises that the test runner takes care of
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },
  {
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { parserOptions: { projectService: false } },
  },
);
