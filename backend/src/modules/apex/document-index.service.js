const { GoogleGenAI } = require('@google/genai');
const { Prisma } = require('@prisma/client');
const { PDFParse } = require('pdf-parse');
const config = require('../../config/env');
const httpError = require('../../utils/httpError');

const EMBEDDING_DIMENSIONS = 768;
const MAX_CHUNK_CHARACTERS = 1400;
const CHUNK_OVERLAP_CHARACTERS = 180;
const EMBEDDING_BATCH_SIZE = 48;
const MAX_DOCUMENT_CHARACTERS = 500_000;
const MAX_RETRIEVED_CHUNKS = 8;

function splitDocument(text) {
  const normalized = text.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim();
  if (!normalized) return [];

  const limited = normalized.slice(0, MAX_DOCUMENT_CHARACTERS);
  const chunks = [];
  let start = 0;
  while (start < limited.length) {
    let end = Math.min(start + MAX_CHUNK_CHARACTERS, limited.length);
    if (end < limited.length) {
      const boundary = limited.lastIndexOf(' ', end);
      if (boundary > start + MAX_CHUNK_CHARACTERS / 2) end = boundary;
    }
    const content = limited.slice(start, end).trim();
    if (content) chunks.push(content);
    if (end === limited.length) break;
    start = Math.max(end - CHUNK_OVERLAP_CHARACTERS, start + 1);
  }
  return chunks;
}

function vectorLiteral(values) {
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS
    || values.some((value) => !Number.isFinite(value))) {
    throw httpError(502, 'INVALID_EMBEDDING_RESPONSE', 'Gemini returned an invalid document embedding.');
  }
  return `[${values.join(',')}]`;
}

function selectRelevantChunks(chunks, queries) {
  const queryTerms = new Set(
    queries.join(' ').toLowerCase().match(/[a-z0-9]{3,}/g) || []
  );
  const rankedChunks = chunks.map((content, sequence) => {
    const terms = new Set(content.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
    const score = [...queryTerms].reduce(
      (total, term) => total + Number(terms.has(term)),
      0
    );
    return { content, sequence, score };
  });
  const relevantChunks = rankedChunks.filter(({ score }) => score > 0);
  return (relevantChunks.length ? relevantChunks : rankedChunks)
    .sort((left, right) => right.score - left.score || left.sequence - right.sequence)
    .slice(0, MAX_RETRIEVED_CHUNKS)
    .map(({ content }) => ({ content }));
}

async function extractMaterialText(material) {
  if (material.mimeType !== 'application/pdf') {
    return new TextDecoder('utf-8', { fatal: true }).decode(material.fileBytes);
  }

  const parser = new PDFParse({ data: Buffer.from(material.fileBytes) });
  try {
    const result = await parser.getText();
    return result.text || '';
  } finally {
    await parser.destroy();
  }
}

function createDocumentIndexService(
  database,
  {
    apiKey = config.geminiApiKey,
    embeddingModel = config.geminiEmbeddingModel,
    timeoutMs = config.geminiTimeoutMs,
    client
  } = {}
) {
  function getClient() {
    if (!client && !apiKey) {
      throw httpError(503, 'GEMINI_NOT_CONFIGURED', 'Document indexing is not configured.');
    }
    return client || new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: timeoutMs,
        retryOptions: { attempts: 1 }
      }
    });
  }

  async function embed(texts, taskType, usage) {
    const startedAt = Date.now();
    try {
      const response = await getClient().models.embedContent({
        model: embeddingModel,
        contents: texts,
        config: {
          outputDimensionality: EMBEDDING_DIMENSIONS,
          taskType
        }
      });
      const embeddings = response.embeddings?.map(({ values }) => vectorLiteral(values));
      if (!embeddings || embeddings.length !== texts.length) {
        throw httpError(502, 'INVALID_EMBEDDING_RESPONSE', 'Gemini returned an incomplete document embedding.');
      }
      await database.apexAiUsage.create({
        data: {
          ...usage,
          taskType: 'DOCUMENT_EMBEDDING',
          status: 'SUCCEEDED',
          modelName: embeddingModel,
          latencyMs: Date.now() - startedAt
        }
      });
      return embeddings;
    } catch (error) {
      await database.apexAiUsage.create({
        data: {
          ...usage,
          taskType: 'DOCUMENT_EMBEDDING',
          status: 'FAILED',
          modelName: embeddingModel,
          latencyMs: Date.now() - startedAt,
          errorCode: typeof error?.code === 'string' ? error.code.slice(0, 80) : 'EMBEDDING_FAILED'
        }
      });
      throw error;
    }
  }

  async function indexMaterial(materialId) {
    const material = await database.apexMaterial.findUnique({
      where: { id: materialId },
      select: {
        id: true,
        uploadedById: true,
        title: true,
        mimeType: true,
        fileBytes: true
      }
    });
    if (!material) return;

    await database.apexMaterial.update({
      where: { id: materialId },
      data: { ingestionStatus: 'PROCESSING', ingestionError: null }
    });
    const chunks = splitDocument(await extractMaterialText(material));
    if (!chunks.length) {
      throw httpError(422, 'NO_DOCUMENT_TEXT', 'No readable text was found in the uploaded material.');
    }

    for (let offset = 0; offset < chunks.length; offset += EMBEDDING_BATCH_SIZE) {
      const batch = chunks.slice(offset, offset + EMBEDDING_BATCH_SIZE);
      const sequences = batch.map((_content, index) => offset + index);
      await database.apexMaterialChunk.createMany({
        data: batch.map((content, index) => ({
          materialId,
          sequence: offset + index,
          content
        })),
        skipDuplicates: true
      });
      const pendingChunks = await database.apexMaterialChunk.findMany({
        where: {
          materialId,
          sequence: { in: sequences },
          isEmbedded: false
        },
        select: { id: true, sequence: true, content: true }
      });
      if (!pendingChunks.length) continue;

      const vectors = await embed(pendingChunks.map(({ content }) => content), 'RETRIEVAL_DOCUMENT', {
        userId: material.uploadedById,
        materialId
      });
      const updates = pendingChunks.map(({ id }, index) => Prisma.sql`(
        ${id}::uuid,
        ${vectors[index]}::vector
      )`);
      await database.$executeRaw(Prisma.sql`
        UPDATE "apex_material_chunks" AS chunks
        SET "embedding" = updated.embedding, "is_embedded" = TRUE
        FROM (VALUES ${Prisma.join(updates)}) AS updated(id, embedding)
        WHERE chunks."id" = updated.id
      `);
    }

    await database.apexMaterial.update({
      where: { id: materialId },
      data: {
        ingestionStatus: 'READY',
        ingestionError: null,
        indexedAt: new Date()
      }
    });
  }

  async function retrieveRelevantChunks({ materialId, studentId, queries }) {
    const vectors = await embed([queries.join('\n')], 'RETRIEVAL_QUERY', {
      userId: studentId,
      materialId
    });
    const queryVector = vectors[0];
    return database.$queryRaw(Prisma.sql`
      SELECT "content", 1 - ("embedding" <=> ${queryVector}::vector) AS "similarity"
      FROM "apex_material_chunks"
      WHERE "material_id" = ${materialId}::uuid
        AND "embedding" IS NOT NULL
      ORDER BY "embedding" <=> ${queryVector}::vector
      LIMIT ${MAX_RETRIEVED_CHUNKS}
    `);
  }

  async function retrieveSourceChunks({ materialId, queries }) {
    const material = await database.apexMaterial.findUnique({
      where: { id: materialId },
      select: { mimeType: true, fileBytes: true }
    });
    if (!material) return [];

    return selectRelevantChunks(
      splitDocument(await extractMaterialText(material)),
      queries
    );
  }

  return { indexMaterial, retrieveRelevantChunks, retrieveSourceChunks };
}

module.exports = {
  CHUNK_OVERLAP_CHARACTERS,
  EMBEDDING_BATCH_SIZE,
  EMBEDDING_DIMENSIONS,
  MAX_CHUNK_CHARACTERS,
  MAX_DOCUMENT_CHARACTERS,
  MAX_RETRIEVED_CHUNKS,
  createDocumentIndexService,
  selectRelevantChunks,
  splitDocument,
  vectorLiteral
};
