const { PDFParse } = require('pdf-parse');
const httpError = require('../../utils/httpError');

const MAX_CHUNK_CHARACTERS = 1400;
const CHUNK_OVERLAP_CHARACTERS = 180;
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

function createDocumentIndexService(database) {
  async function indexMaterial(materialId) {
    const material = await database.apexMaterial.findUnique({
      where: { id: materialId },
      select: {
        id: true,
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

    await database.apexMaterialChunk.createMany({
      data: chunks.map((content, sequence) => ({
        materialId,
        sequence,
        content
      })),
      skipDuplicates: true
    });

    await database.apexMaterial.update({
      where: { id: materialId },
      data: {
        ingestionStatus: 'READY',
        ingestionError: null,
        indexedAt: new Date()
      }
    });
  }

  async function retrieveRelevantChunks({ materialId, queries }) {
    const chunks = await database.apexMaterialChunk.findMany({
      where: { materialId },
      orderBy: { sequence: 'asc' },
      select: { content: true }
    });
    return selectRelevantChunks(chunks.map(({ content }) => content), queries);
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
  MAX_CHUNK_CHARACTERS,
  MAX_DOCUMENT_CHARACTERS,
  MAX_RETRIEVED_CHUNKS,
  createDocumentIndexService,
  selectRelevantChunks,
  splitDocument
};
