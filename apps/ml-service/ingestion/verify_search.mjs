let neon;
try {
  const neonPkg = await import('../../api/node_modules/@neondatabase/serverless/index.mjs');
  neon = neonPkg.neon;
} catch {
  const neonPkg = await import('../../../node_modules/.pnpm/@neondatabase+serverless@0.10.4/node_modules/@neondatabase/serverless/index.mjs');
  neon = neonPkg.neon;
}

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) process.exit(1);

const sql = neon(dbUrl);

console.log('Testing pgvector semantic similarity search on destination_chunks...');

const sampleRow = await sql`
  SELECT id, destination_name, section_title, content, embedding
  FROM destination_chunks
  WHERE destination_name = 'Kyoto'
  LIMIT 1;
`;

if (sampleRow[0]) {
  const queryVec = sampleRow[0].embedding;
  const similar = await sql`
    SELECT id, destination_name, section_title, LEFT(content, 90) AS preview,
           ROUND((1 - (embedding <=> ${queryVec}::vector))::numeric, 4) AS similarity_score
    FROM destination_chunks
    WHERE destination_name = 'Kyoto'
    ORDER BY embedding <=> ${queryVec}::vector ASC
    LIMIT 3;
  `;
  console.log('Top 3 semantic matches in Kyoto:');
  console.table(similar);
}

const count = await sql`SELECT destination_name, COUNT(*) as chunks_count FROM destination_chunks GROUP BY destination_name ORDER BY chunks_count DESC;`;
console.log('Total ingested chunks summary:');
console.table(count);
