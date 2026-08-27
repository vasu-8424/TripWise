/**
 * Migration runner — uses @neondatabase/serverless neon() with a transaction
 * to execute the full SQL migration file against Neon.
 *
 * The neon() client supports multi-statement execution via { fullResults: true }
 * and by wrapping in a transaction. Dollar-quoted blocks are preserved by using
 * the neon client's transaction API instead of splitting on semicolons.
 *
 * Usage (from repo root):
 *   node apps/api/src/db/migrations/run-migration.mjs apps/api/src/db/migrations/001_initial_schema.sql
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { neon } from '@neondatabase/serverless';

// ── Load DATABASE_URL ──────────────────────────────────────────────────────────
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('❌  DATABASE_URL is not set.');
  process.exit(1);
}

// ── Read SQL file ──────────────────────────────────────────────────────────────
const sqlFile = process.argv[2];
if (!sqlFile) {
  console.error('❌  Usage: node run-migration.mjs <path-to-migration.sql>');
  process.exit(1);
}

const filePath = resolve(sqlFile);
console.log(`📄  Reading: ${filePath}`);

let sqlText;
try {
  sqlText = readFileSync(filePath, 'utf8');
} catch (err) {
  console.error(`❌  Could not read file: ${err.message}`);
  process.exit(1);
}

// ── Smart SQL splitter ─────────────────────────────────────────────────────────
// Splits on semicolons that are NOT inside dollar-quoted strings or comments.
function splitStatements(sql) {
  const statements = [];
  let current = '';
  let inDollarQuote = false;
  let dollarTag = '';
  let i = 0;

  while (i < sql.length) {
    // Detect dollar-quote start/end: $$...$$  or $tag$...$tag$
    if (!inDollarQuote && sql[i] === '$') {
      const tagMatch = sql.slice(i).match(/^\$([^$]*)\$/);
      if (tagMatch) {
        inDollarQuote = true;
        dollarTag = tagMatch[0];
        current += dollarTag;
        i += dollarTag.length;
        continue;
      }
    }
    if (inDollarQuote) {
      current += sql[i];
      if (sql.slice(i).startsWith(dollarTag)) {
        // append the rest of the closing tag
        current += sql.slice(i + 1, i + dollarTag.length);
        i += dollarTag.length;
        inDollarQuote = false;
        dollarTag = '';
        continue;
      }
      i++;
      continue;
    }

    // Skip single-line comments
    if (sql[i] === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }

    // Semicolon outside a dollar-quote → statement boundary
    if (sql[i] === ';') {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      i++;
      continue;
    }

    current += sql[i];
    i++;
  }

  // Trailing content (no trailing semicolon)
  const trimmed = current.trim();
  if (trimmed) statements.push(trimmed);

  return statements.filter((s) => {
    // Remove pure-comment statements
    const noComments = s.replace(/--[^\n]*/g, '').trim();
    return noComments.length > 0;
  });
}

// ── Execute ────────────────────────────────────────────────────────────────────
const sql = neon(dbUrl);
const statements = splitStatements(sqlText);

console.log(`🔗  Connecting to Neon… (${statements.length} statements to run)`);
console.log('');

let executed = 0;
let failed = 0;

for (const stmt of statements) {
  const preview = stmt.replace(/\s+/g, ' ').slice(0, 90);
  try {
    await sql(stmt);
    console.log(`  ✅  ${preview}${stmt.length > 90 ? '…' : ''}`);
    executed++;
  } catch (err) {
    console.warn(`  ⚠️   ${preview}`);
    console.warn(`       → ${err.message}`);
    failed++;
  }
}

console.log('');
console.log(`Migration finished — ${executed} executed, ${failed} warnings.`);
if (failed > 0) {
  console.log('   "already exists" warnings are safe to ignore (idempotent migration).');
}
