CREATE TABLE "apex_materials" (
    "id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "classroom_id" UUID,
    "title" VARCHAR(160) NOT NULL,
    "original_file_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "file_bytes" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "apex_materials_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "apex_materials_uploaded_by_id_created_at_idx"
    ON "apex_materials"("uploaded_by_id", "created_at");
CREATE INDEX "apex_materials_classroom_id_created_at_idx"
    ON "apex_materials"("classroom_id", "created_at");

ALTER TABLE "apex_materials"
    ADD CONSTRAINT "apex_materials_uploaded_by_id_fkey"
    FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "apex_materials"
    ADD CONSTRAINT "apex_materials_classroom_id_fkey"
    FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "learning_decks" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "source_material_id" UUID,
    "title" VARCHAR(160) NOT NULL,
    "model_name" VARCHAR(100) NOT NULL,
    "slides" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "learning_decks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "learning_decks_student_id_created_at_idx"
    ON "learning_decks"("student_id", "created_at");

ALTER TABLE "learning_decks"
    ADD CONSTRAINT "learning_decks_student_id_fkey"
    FOREIGN KEY ("student_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "learning_decks"
    ADD CONSTRAINT "learning_decks_source_material_id_fkey"
    FOREIGN KEY ("source_material_id") REFERENCES "apex_materials"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "learning_deck_topics" (
    "deck_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    CONSTRAINT "learning_deck_topics_pkey" PRIMARY KEY ("deck_id", "topic_id")
);

CREATE INDEX "learning_deck_topics_topic_id_idx"
    ON "learning_deck_topics"("topic_id");

ALTER TABLE "learning_deck_topics"
    ADD CONSTRAINT "learning_deck_topics_deck_id_fkey"
    FOREIGN KEY ("deck_id") REFERENCES "learning_decks"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "learning_deck_topics"
    ADD CONSTRAINT "learning_deck_topics_topic_id_fkey"
    FOREIGN KEY ("topic_id") REFERENCES "topics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
