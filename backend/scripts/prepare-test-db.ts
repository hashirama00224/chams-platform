/**
 * Prépare la base de tests : charge `.env.test`, vérifie que le nom de base
 * se termine par `_test`, applique le schéma, exécute le seed de test puis
 * installe le rôle applicatif et la RLS forcée (S0.6).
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

const urlAdmin = process.env.DATABASE_URL_ADMIN || process.env.DATABASE_URL || '';
if (!urlAdmin) {
  throw new Error('DATABASE_URL_ADMIN (ou .env.test) est requis pour préparer la base de tests.');
}

const nomBase = decodeURIComponent(new URL(urlAdmin).pathname.replace(/^\//, ''));
if (!nomBase.endsWith('_test')) {
  throw new Error(`Refus : la base « ${nomBase} » ne se termine pas par _test.`);
}

const env = { ...process.env, DATABASE_URL: urlAdmin, NODE_ENV: 'test' };
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

console.log(`Préparation de la base de tests « ${nomBase} »…`);
// La base de test est jetable : on accepte les pertes de données liées aux
// évolutions de schéma (colonne supprimée, contrainte ajoutée...).
execFileSync(npx, ['prisma', 'db', 'push', '--skip-generate', '--accept-data-loss'], {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
execFileSync(npx, ['ts-node', 'prisma/seed.test.ts'], {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
execFileSync(npx, ['ts-node', 'scripts/setup-rls.ts'], {
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
console.log('Base de tests prête (RLS forcée).');
