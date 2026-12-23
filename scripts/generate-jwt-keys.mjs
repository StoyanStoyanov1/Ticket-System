import { generateKeyPairSync } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const path = '.env';
const env = readFileSync(path, 'utf8');

if (/^JWT_PRIVATE_KEY=.+$/m.test(env)) {
  console.log('JWT keys already exist in .env');
  process.exit(0);
}

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const encode = (key) => Buffer.from(key).toString('base64');
const rest = env.replace(/^JWT_(PRIVATE|PUBLIC)_KEY=.*\n?/gm, '').replace(/\n*$/, '\n');

writeFileSync(
  path,
  `${rest}JWT_PRIVATE_KEY=${encode(privateKey)}\nJWT_PUBLIC_KEY=${encode(publicKey)}\n`,
);
console.log('JWT keys added to .env');
