/** @type {import('eslint').Linter.Config} */
module.exports = {
  extends: ['../../.eslintrc.js'],
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  rules: {
    // NestJS uses decorators extensively — relax some rules
    '@typescript-eslint/no-explicit-any': 'warn',
    // Allow empty constructor bodies (common in NestJS DI)
    'no-useless-constructor': 'off',
    '@typescript-eslint/no-useless-constructor': 'off',
  },
};
