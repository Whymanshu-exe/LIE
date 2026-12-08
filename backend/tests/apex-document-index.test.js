const test = require('node:test');
const assert = require('node:assert/strict');
const {
  EMBEDDING_DIMENSIONS,
  MAX_CHUNK_CHARACTERS,
  MAX_RETRIEVED_CHUNKS,
  createDocumentIndexService,
  selectRelevantChunks,
  splitDocument,
  vectorLiteral
} = require('../src/modules/apex/document-index.service');

test('document splitting bounds chunk size and retains a small overlap', () => {
  const chunks = splitDocument('A'.repeat(MAX_CHUNK_CHARACTERS * 2 - 180));
  assert.equal(chunks.length, 2);
  assert.ok(chunks.every((chunk) => chunk.length <= MAX_CHUNK_CHARACTERS));
  assert.equal(
    chunks[1].slice(0, 180),
    chunks[0].slice(-180)
  );
  assert.ok(MAX_RETRIEVED_CHUNKS <= 8);
});

test('source retrieval selects topic-relevant chunks and limits the context', () => {
  const chunks = [
    'A brief introduction to the course.',
    ...Array.from({ length: 10 }, (_value, index) => `ABAP tables passage ${index}.`),
    'Unrelated passage.'
  ];

  const relevant = selectRelevantChunks(chunks, ['ABAP tables']);

  assert.equal(relevant.length, MAX_RETRIEVED_CHUNKS);
  assert.equal(relevant[0].content, 'ABAP tables passage 0.');
});

test('source passages can be retrieved before background embeddings complete', async () => {
  const service = createDocumentIndexService({
    apexMaterial: {
      findUnique: async () => ({
        mimeType: 'text/plain',
        fileBytes: Buffer.from('Overview. ABAP tables organize business data.', 'utf8')
      })
    }
  });

  const chunks = await service.retrieveSourceChunks({
    materialId: 'material-id',
    queries: ['ABAP tables']
  });

  assert.equal(chunks.length, 1);
  assert.match(chunks[0].content, /ABAP tables/);
});

test('pgvector serialization rejects malformed embedding dimensions and values', () => {
  const vector = vectorLiteral(Array(EMBEDDING_DIMENSIONS).fill(0.25));
  assert.equal(vector.split(',').length, EMBEDDING_DIMENSIONS);
  assert.ok(vector.startsWith('[') && vector.endsWith(']'));

  assert.throws(
    () => vectorLiteral([0.1, 0.2]),
    { code: 'INVALID_EMBEDDING_RESPONSE', status: 502 }
  );
  assert.throws(
    () => vectorLiteral(Array(EMBEDDING_DIMENSIONS).fill(Number.NaN)),
    { code: 'INVALID_EMBEDDING_RESPONSE', status: 502 }
  );
});
