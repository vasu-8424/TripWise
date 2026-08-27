/** @type {import('eslint').Linter.Config} */
module.exports = {
  extends: ['../../.eslintrc.js'],
  rules: {
    // Types-only package — no console statements
    'no-console': 'error',
  },
};
