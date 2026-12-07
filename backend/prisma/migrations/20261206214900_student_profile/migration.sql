ALTER TABLE "users"
ADD COLUMN "display_name" VARCHAR(160),
ADD COLUMN "profile_avatar" VARCHAR(32),
ADD COLUMN "grade" INTEGER,
ADD COLUMN "interested_subjects" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
