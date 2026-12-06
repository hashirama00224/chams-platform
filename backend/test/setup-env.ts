/**
 * Charge `.env.test` avant tout import de l'application et refuse de lancer
 * la suite e2e sur une base qui n'est pas explicitement une base de test.
 *
 * Règle : le nom de la base doit se terminer par `_test`.
 */
import * as fs from 'fs';
import * as path from 'path';

function loadEnvFile(file: string) {
  if (!fs.existsSync(file)) return;
  const contenu = fs.readFileSync(file, 'utf8');
  for (const ligne of contenu.split(/\r?\n/)) {
    const nettoyee = ligne.trim();
    if (!nettoyee || nettoyee.startsWith('#')) continue;
    const index = nettoyee.indexOf('=');
    if (index === -1) continue;
    const cle = nettoyee.slice(0, index).trim();
    const valeur = nettoyee.slice(index + 1).trim().replace(/^["']|["']$/g, '');
    // Les variables déjà définies par l'environnement (CI) sont prioritaires.
    if (process.env[cle] === undefined) process.env[cle] = valeur;
  }
}

loadEnvFile(path.resolve(__dirname, '..', '.env.test'));

const databaseUrl = process.env.DATABASE_URL || '';
if (!databaseUrl) {
  throw new Error(
    'Suite e2e refusée : DATABASE_URL est absent. Définissez DATABASE_URL_TEST (ou .env.test).',
  );
}

let nomBase = '';
try {
  nomBase = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ''));
} catch {
  throw new Error('Suite e2e refusée : DATABASE_URL est invalide.');
}

if (!nomBase.endsWith('_test')) {
  throw new Error(
    `Suite e2e refusée : la base « ${nomBase} » ne se termine pas par _test. ` +
      'Les tests ne doivent jamais tourner sur la base de développement ou de production.',
  );
}

process.env.NODE_ENV = 'test';
