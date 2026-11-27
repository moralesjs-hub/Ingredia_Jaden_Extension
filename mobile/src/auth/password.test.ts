import { isValidPassword } from './password';

const cases: Array<[string, boolean]> = [
  ['', false],
  ['short1', false],
  ['longpassword', false],
  ['longpass1', true],
  ['12345678', true],
];

for (const [password, expected] of cases) {
  if (isValidPassword(password) !== expected) {
    throw new Error(`Password validator returned an unexpected result for "${password}".`);
  }
}

console.log('Password validator tests passed.');
