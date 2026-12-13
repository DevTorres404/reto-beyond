module.exports = {
  root: true,
  env: { es2022: true, jest: true },
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  ignorePatterns: ['node_modules/', '.expo/'],
  overrides: [
    {
      files: ['app/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': ['error', {
          paths: [
            { name: 'expo-sqlite', message: 'Access SQLite through repositories or use cases.' },
            { name: 'expo-secure-store', message: 'Access SecureStore through use cases.' }
          ],
          patterns: [{
            group: ['**/services/http/**', '**/HttpClient', '**/HttpClient.*'],
            message: 'Screens and features must not import the HTTP client directly.'
          }]
        }]
      }
    }
  ]
};
