/**
 * Prépare la base de tests : charge `.env.test`, vérifie que le nom de base
 * se termine par `_test`, applique le schéma et exécute le seed de test.
 */
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

function loadEnvFile(file: string) {
  if (!fs.existsSync(file)) return;
  for (const ligne of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const nettoyee = ligne.trim();
    if (!nettoyee || nettoyee.startsWith('#')) continue;
    const index = nettoyee.indexOf('=');
    if (index === -1) continue;
    const cle = nettoyee.slice(0, index).trim();
    const valeur = nettoyee.slice(index + 1).trim().replace(/^["']|["']$/g, '');
    if (process.env[cle] === undefined) process.env[cle] = valeur;
  }
}

loadEnvFile(path.resolve(__dirname, '..', '.env.test'));

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_TEST || '';
if (!url) throw new Error('DATABASE_URL_TEST (ou .env.test) est requis pour préparer la base de tests.');

const nomBase = decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
if (!nomBase.endsWith('_test')) {
  throw new Error(`Refus : la base « ${nomBase} » ne se termine pas par _test.`);
}

const env = { ...process.env, DATABASE_URL: url, NODE_ENV: 'test' };
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

console.log(`Préparation de la base de tests « ${nomBase} »…`);
execFileSync(npx, ['prisma', 'db', 'push', '--skip-generate'], { env, stdio: 'inherit' });
execFileSync(npx, ['ts-node', 'prisma/seed.test.ts'], { env, stdio: 'inherit' });
console.log('Base de tests prête.');
