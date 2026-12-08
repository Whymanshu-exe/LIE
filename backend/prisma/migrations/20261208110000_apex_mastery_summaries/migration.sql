CREATE TABLE "student_topic_mastery_summaries" (
  "student_id" UUID NOT NULL,
  "topic_id" UUID NOT NULL,
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "response_count" INTEGER NOT NULL DEFAULT 0,
  "correct_count" INTEGER NOT NULL DEFAULT 0,
  "recent_scores" JSONB NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_topic_mastery_summaries_pkey" PRIMARY KEY ("student_id", "topic_id")
);

CREATE INDEX "student_topic_mastery_summaries_topic_id_updated_at_idx"
  ON "student_topic_mastery_summaries"("topic_id", "updated_at");

ALTER TABLE "student_topic_mastery_summaries"
  ADD CONSTRAINT "student_topic_mastery_summaries_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_topic_mastery_summaries"
  ADD CONSTRAINT "student_topic_mastery_summaries_topic_id_fkey"
  FOREIGN KEY ("topic_id") REFERENCES "topics"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

WITH attempt_data AS (
  SELECT
    "student_id",
    "topic_id",
    "attempt_id",
    "submitted_at",
    "response_count",
    "correct_count",
    ("correct_count"::NUMERIC / "response_count") * 100 AS "score"
  FROM "student_topic_attempts"
),
ranked_attempts AS (
  SELECT
    "attempt_data".*,
    ROW_NUMBER() OVER (
      PARTITION BY "student_id", "topic_id"
      ORDER BY "submitted_at" DESC, "attempt_id" DESC
    ) AS "recent_rank"
  FROM "attempt_data"
),
attempt_totals AS (
  SELECT
    "student_id",
    "topic_id",
    COUNT(*)::INTEGER AS "attempt_count",
    SUM("response_count")::INTEGER AS "response_count",
    SUM("correct_count")::INTEGER AS "correct_count"
  FROM "attempt_data"
  GROUP BY "student_id", "topic_id"
)
INSERT INTO "student_topic_mastery_summaries" (
  "student_id",
  "topic_id",
  "attempt_count",
  "response_count",
  "correct_count",
  "recent_scores"
)
SELECT
  "totals"."student_id",
  "totals"."topic_id",
  "totals"."attempt_count",
  "totals"."response_count",
  "totals"."correct_count",
  COALESCE((
    SELECT JSONB_AGG(
      JSONB_BUILD_OBJECT(
        'score', "recent"."score",
        'submittedAt', "recent"."submitted_at",
        'attemptId', "recent"."attempt_id"
      )
      ORDER BY "recent"."submitted_at", "recent"."attempt_id"
    )
    FROM (
      SELECT "score", "submitted_at", "attempt_id"
      FROM "ranked_attempts"
      WHERE
        "student_id" = "totals"."student_id"
        AND "topic_id" = "totals"."topic_id"
        AND "recent_rank" <= 4
    ) AS recent
  ), '[]'::jsonb)
FROM "attempt_totals" AS "totals";
