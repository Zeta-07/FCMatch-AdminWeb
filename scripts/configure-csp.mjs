import { readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

function parseStrictOrigin(raw, envName) {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('*')) {
    throw new Error(`${envName} no es válida.`);
  }
  const url = new URL(trimmed);
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    url.origin !== trimmed ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback))
  ) {
    throw new Error(`${envName} no es un origen seguro permitido.`);
  }
  return url.origin;
}

let local = {};
try {
  local = parseEnv(await readFile('.env', 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const apiBaseUrl =
  process.env['PUBLIC_API_BASE_URL'] ??
  local['PUBLIC_API_BASE_URL'] ??
  'http://localhost:3000/api/v1';
const rawStorageOrigin =
  process.env['PUBLIC_EVIDENCE_STORAGE_ORIGIN'] ?? local['PUBLIC_EVIDENCE_STORAGE_ORIGIN'] ?? '';
const evidenceStorageOrigin = rawStorageOrigin.trim()
  ? parseStrictOrigin(rawStorageOrigin, 'PUBLIC_EVIDENCE_STORAGE_ORIGIN')
  : null;
const apiOrigin = /^https?:\/\//.test(apiBaseUrl)
  ? parseStrictOrigin(new URL(apiBaseUrl).origin, 'PUBLIC_API_BASE_URL')
  : null;

const imgSources = ["'self'", 'data:', ...(evidenceStorageOrigin ? [evidenceStorageOrigin] : [])];
const connectSources = [
  "'self'",
  ...(apiOrigin ? [apiOrigin] : []),
  ...(evidenceStorageOrigin && evidenceStorageOrigin !== apiOrigin ? [evidenceStorageOrigin] : []),
];
const documentCsp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  `img-src ${imgSources.join(' ')}`,
  `connect-src ${connectSources.join(' ')}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const indexTemplate = await readFile('src/index.html', 'utf8');
const cspPattern = /<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/;
if (!cspPattern.test(indexTemplate)) {
  throw new Error('src/index.html no contiene la etiqueta Content-Security-Policy.');
}
const generatedIndex = indexTemplate.replace(
  cspPattern,
  `<meta http-equiv="Content-Security-Policy" content="${documentCsp}" />`,
);
await writeFile('src/index.generated.html', generatedIndex, 'utf8');
console.info('CSP efectiva de documento generada para AdminWeb.');
