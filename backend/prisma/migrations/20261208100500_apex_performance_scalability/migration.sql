CREATE EXTENSION IF NOT EXISTS vector;

CREATE TYPE "ApexIngestionStatus" AS ENUM ('PENDING', 'PROCESSING', 'READY', 'FAILED');
CREATE TYPE "LearningDeckJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
CREATE TYPE "ApexAiTaskType" AS ENUM ('DOCUMENT_EMBEDDING', 'DECK_GENERATION');
CREATE TYPE "ApexAiUsageStatus" AS ENUM ('SUCCEEDED', 'FAILED');

ALTER TABLE "apex_materials"
  ADD COLUMN "ingestion_status" "ApexIngestionStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "ingestion_error" VARCHAR(80),
  ADD COLUMN "indexed_at" TIMESTAMPTZ(3);

CREATE INDEX "apex_materials_ingestion_status_created_at_idx"
  ON "apex_materials"("ingestion_status", "created_at");

CREATE TABLE "apex_material_chunks" (
  "id" UUID NOT NULL,
  "material_id" UUID NOT NULL,
  "sequence" INTEGER NOT NULL,
  "content" TEXT NOT NULL,
  "is_embedded" BOOLEAN NOT NULL DEFAULT FALSE,
  "embedding" vector(768),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "apex_material_chunks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "apex_material_chunks_material_id_sequence_key"
  ON "apex_material_chunks"("material_id", "sequence");
CREATE INDEX "apex_material_chunks_material_id_sequence_idx"
  ON "apex_material_chunks"("material_id", "sequence");
CREATE INDEX "apex_material_chunks_embedding_hnsw_idx"
  ON "apex_material_chunks" USING hnsw ("embedding" vector_cosine_ops)
  WHERE "embedding" IS NOT NULL;

ALTER TABLE "apex_material_chunks"
  ADD CONSTRAINT "apex_material_chunks_material_id_fkey"
  FOREIGN KEY ("material_id") REFERENCES "apex_materials"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "learning_decks"
  ADD COLUMN "cache_key" VARCHAR(64);

CREATE UNIQUE INDEX "learning_decks_student_id_cache_key_key"
  ON "learning_decks"("student_id", "cache_key");

CREATE TABLE "learning_deck_jobs" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "material_id" UUID NOT NULL,
  "deck_id" UUID,
  "request_fingerprint" VARCHAR(64) NOT NULL,
  "topics" JSONB NOT NULL,
  "status" "LearningDeckJobStatus" NOT NULL DEFAULT 'QUEUED',
  "progress" INTEGER NOT NULL DEFAULT 0,
  "error_code" VARCHAR(80),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "learning_deck_jobs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "learning_deck_jobs_student_id_request_fingerprint_key"
  ON "learning_deck_jobs"("student_id", "request_fingerprint");
CREATE INDEX "learning_deck_jobs_student_id_created_at_idx"
  ON "learning_deck_jobs"("student_id", "created_at");
CREATE INDEX "learning_deck_jobs_status_updated_at_idx"
  ON "learning_deck_jobs"("status", "updated_at");

ALTER TABLE "learning_deck_jobs"
  ADD CONSTRAINT "learning_deck_jobs_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learning_deck_jobs"
  ADD CONSTRAINT "learning_deck_jobs_material_id_fkey"
  FOREIGN KEY ("material_id") REFERENCES "apex_materials"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learning_deck_jobs"
  ADD CONSTRAINT "learning_deck_jobs_deck_id_fkey"
  FOREIGN KEY ("deck_id") REFERENCES "learning_decks"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "apex_ai_usage" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "material_id" UUID,
  "job_id" UUID,
  "task_type" "ApexAiTaskType" NOT NULL,
  "status" "ApexAiUsageStatus" NOT NULL,
  "model_name" VARCHAR(100) NOT NULL,
  "latency_ms" INTEGER NOT NULL,
  "prompt_tokens" INTEGER,
  "output_tokens" INTEGER,
  "total_tokens" INTEGER,
  "error_code" VARCHAR(80),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "apex_ai_usage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "apex_ai_usage_user_id_created_at_idx"
  ON "apex_ai_usage"("user_id", "created_at");
CREATE INDEX "apex_ai_usage_task_type_created_at_idx"
  ON "apex_ai_usage"("task_type", "created_at");

ALTER TABLE "apex_ai_usage"
  ADD CONSTRAINT "apex_ai_usage_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "apex_ai_usage"
  ADD CONSTRAINT "apex_ai_usage_material_id_fkey"
  FOREIGN KEY ("material_id") REFERENCES "apex_materials"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "apex_ai_usage"
  ADD CONSTRAINT "apex_ai_usage_job_id_fkey"
  FOREIGN KEY ("job_id") REFERENCES "learning_deck_jobs"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
