import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'public/**', 'test-results/**'] },
  { files: ['src/**/*.ts', 'tests/**/*.ts'], extends: tseslint.configs.recommended }
);
