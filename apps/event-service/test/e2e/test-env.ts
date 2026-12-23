import { generateKeyPairSync } from 'node:crypto';
import { testDatabaseUrl } from './test-database.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

process.env.EVENT_DB_URL = testDatabaseUrl().toString();
process.env.JWT_PRIVATE_KEY = Buffer.from(privateKey).toString('base64');
process.env.JWT_PUBLIC_KEY = Buffer.from(publicKey).toString('base64');
process.env.REDIS_URL = 'redis://localhost:6379/15';
process.env.OUTBOX_RELAY_ENABLED = 'false';
