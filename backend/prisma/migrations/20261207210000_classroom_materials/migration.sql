CREATE TABLE "classroom_materials" (
    "id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "shared_by_id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" VARCHAR(1000),
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "classroom_materials_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "classroom_materials_classroom_id_created_at_idx"
    ON "classroom_materials"("classroom_id", "created_at");

ALTER TABLE "classroom_materials"
    ADD CONSTRAINT "classroom_materials_classroom_id_fkey"
    FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "classroom_materials"
    ADD CONSTRAINT "classroom_materials_shared_by_id_fkey"
    FOREIGN KEY ("shared_by_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
