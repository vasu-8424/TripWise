/** @type {import('eslint').Linter.Config} */
module.exports = {
  extends: ['../../.eslintrc.js', 'next/core-web-vitals'],
  rules: {
    '@next/next/no-html-link-for-pages': 'error',
    'import/no-unresolved': 'off', // TypeScript already checks imports
  },
};
