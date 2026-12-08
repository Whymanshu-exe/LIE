CREATE TABLE "topic_prerequisites" (
    "topic_id" UUID NOT NULL,
    "prerequisite_topic_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "topic_prerequisites_pkey" PRIMARY KEY ("topic_id", "prerequisite_topic_id"),
    CONSTRAINT "topic_prerequisites_not_self_check" CHECK ("topic_id" <> "prerequisite_topic_id")
);

CREATE INDEX "topic_prerequisites_prerequisite_topic_id_topic_id_idx"
    ON "topic_prerequisites"("prerequisite_topic_id", "topic_id");

ALTER TABLE "topic_prerequisites"
    ADD CONSTRAINT "topic_prerequisites_topic_id_fkey"
    FOREIGN KEY ("topic_id") REFERENCES "topics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "topic_prerequisites"
    ADD CONSTRAINT "topic_prerequisites_prerequisite_topic_id_fkey"
    FOREIGN KEY ("prerequisite_topic_id") REFERENCES "topics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "question_topics" (
    "question_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    CONSTRAINT "question_topics_pkey" PRIMARY KEY ("question_id", "topic_id")
);

CREATE INDEX "question_topics_topic_id_question_id_idx"
    ON "question_topics"("topic_id", "question_id");

ALTER TABLE "question_topics"
    ADD CONSTRAINT "question_topics_question_id_fkey"
    FOREIGN KEY ("question_id") REFERENCES "quiz_questions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "question_topics"
    ADD CONSTRAINT "question_topics_topic_id_fkey"
    FOREIGN KEY ("topic_id") REFERENCES "topics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "question_topics" ("question_id", "topic_id")
SELECT "quiz_questions"."id", "quizzes"."topic_id"
FROM "quiz_questions"
JOIN "quizzes" ON "quizzes"."id" = "quiz_questions"."quiz_id"
ON CONFLICT DO NOTHING;

CREATE TABLE "student_topic_attempts" (
    "attempt_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL,
    "response_count" INTEGER NOT NULL,
    "correct_count" INTEGER NOT NULL,
    CONSTRAINT "student_topic_attempts_pkey" PRIMARY KEY ("attempt_id", "topic_id"),
    CONSTRAINT "student_topic_attempts_response_count_check" CHECK ("response_count" > 0),
    CONSTRAINT "student_topic_attempts_correct_count_check"
        CHECK ("correct_count" >= 0 AND "correct_count" <= "response_count")
);

CREATE INDEX "student_topic_attempts_student_id_topic_id_submitted_at_idx"
    ON "student_topic_attempts"("student_id", "topic_id", "submitted_at");

CREATE INDEX "student_topic_attempts_topic_id_submitted_at_idx"
    ON "student_topic_attempts"("topic_id", "submitted_at");

ALTER TABLE "student_topic_attempts"
    ADD CONSTRAINT "student_topic_attempts_attempt_id_fkey"
    FOREIGN KEY ("attempt_id") REFERENCES "quiz_attempts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_topic_attempts"
    ADD CONSTRAINT "student_topic_attempts_student_id_fkey"
    FOREIGN KEY ("student_id") REFERENCES "users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_topic_attempts"
    ADD CONSTRAINT "student_topic_attempts_topic_id_fkey"
    FOREIGN KEY ("topic_id") REFERENCES "topics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "student_topic_attempts" (
    "attempt_id",
    "student_id",
    "topic_id",
    "submitted_at",
    "response_count",
    "correct_count"
)
SELECT
    "quiz_answers"."attempt_id",
    "quiz_attempts"."user_id",
    "question_topics"."topic_id",
    "quiz_attempts"."submitted_at",
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE "quiz_answers"."is_correct")::INTEGER
FROM "quiz_answers"
JOIN "quiz_attempts" ON "quiz_attempts"."id" = "quiz_answers"."attempt_id"
JOIN "question_topics" ON "question_topics"."question_id" = "quiz_answers"."question_id"
GROUP BY
    "quiz_answers"."attempt_id",
    "quiz_attempts"."user_id",
    "question_topics"."topic_id",
    "quiz_attempts"."submitted_at"
ON CONFLICT DO NOTHING;
