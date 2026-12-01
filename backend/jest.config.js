module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  roots: ['<rootDir>/test'],
  testEnvironment: 'node',
  // Tests unitaires uniquement : les suites e2e sont lancées via `npm run test:e2e`
  testRegex: '(?<!e2e)\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
};
