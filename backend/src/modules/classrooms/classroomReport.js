const WEAK = 50;
const STRONG = 75;
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const level = (p) => (p < WEAK ? 'WEAK' : p < STRONG ? 'DEVELOPING' : 'STRONG');
const short = (s, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const avgOf = (list) => (list.length ? Math.round(list.reduce((s, x) => s + x, 0) / list.length) : null);

function buildClassroomReport({ classroom, students, attempts, now = new Date() }) {
  const topics = new Map();
  const questions = new Map();
  const people = new Map(students.map((s) => [s.id, {
    id: s.id, name: s.name, attempts: [], total: 0, correct: 0, confidentWrong: 0, topics: new Map()
  }]));

  for (const a of attempts) {
    const p = people.get(a.userId);
    if (!p) continue;
    p.attempts.push({ at: new Date(a.submittedAt), score: a.scorePercent });

    for (const ans of a.answers) {
      const wrong = !ans.isCorrect;
      const sure = ans.confidence === 'HIGH';

      const t = topics.get(a.topicId) || {
        topicId: a.topicId, topic: a.topicName, total: 0, correct: 0, confidentWrong: 0, luckyGuesses: 0
      };
      t.total += 1;
      if (!wrong) t.correct += 1;
      if (wrong && sure) t.confidentWrong += 1;
      if (!wrong && ans.confidence === 'LOW') t.luckyGuesses += 1;
      topics.set(a.topicId, t);

      const q = questions.get(ans.questionId) || {
        questionId: ans.questionId, prompt: ans.prompt, quiz: a.quizTitle,
        options: ans.options || [], total: 0, wrong: 0, picks: {}
      };
      q.total += 1;
      if (wrong) {
        q.wrong += 1;
        q.picks[ans.selectedOption] = (q.picks[ans.selectedOption] || 0) + 1;
      }
      questions.set(ans.questionId, q);

      p.total += 1;
      if (!wrong) p.correct += 1;
      if (wrong && sure) p.confidentWrong += 1;
      const pt = p.topics.get(a.topicId) || { topic: a.topicName, total: 0, correct: 0 };
      pt.total += 1;
      if (!wrong) pt.correct += 1;
      p.topics.set(a.topicId, pt);
    }
  }

  const topicRows = [...topics.values()]
    .map((t) => {
      const accuracy = pct(t.correct, t.total);
      return { ...t, accuracy, level: level(accuracy), confidentWrongRate: pct(t.confidentWrong, t.total) };
    })
    .sort((a, b) => a.accuracy - b.accuracy);

  const questionRows = [...questions.values()]
    .filter((q) => q.total >= 3)
    .map((q) => {
      const top = Object.entries(q.picks).sort((a, b) => b[1] - a[1])[0];
      const idx = top ? Number(top[0]) : null;
      return {
        questionId: q.questionId,
        prompt: q.prompt,
        quiz: q.quiz,
        attempts: q.total,
        wrongRate: pct(q.wrong, q.total),
        commonWrongAnswer: idx === null ? null : (q.options[idx] ?? `Option ${idx + 1}`)
      };
    })
    .filter((q) => q.wrongRate >= 50)
    .sort((a, b) => b.wrongRate - a.wrongRate)
    .slice(0, 5);

  const studentRows = [...people.values()].map((p) => {
    const sorted = [...p.attempts].sort((a, b) => a.at - b.at);
    const avgScore = avgOf(sorted.map((x) => x.score));
    let trend = 0;
    if (sorted.length >= 2) {
      const prevAvg = avgOf(sorted.slice(0, -1).map((x) => x.score));
      trend = sorted[sorted.length - 1].score - prevAvg;
    }
    const weakTopics = [...p.topics.values()]
      .filter((t) => t.total >= 3 && pct(t.correct, t.total) < WEAK)
      .map((t) => t.topic);

    const reasons = [];
    if (!sorted.length) reasons.push('No quiz attempts yet');
    if (avgScore !== null && avgScore < WEAK) reasons.push(`Average score ${avgScore}%`);
    if (trend <= -15) reasons.push(`Latest score dropped ${Math.abs(trend)} points`);
    if (p.total && pct(p.confidentWrong, p.total) >= 25) reasons.push('Often confident but wrong');

    return {
      id: p.id, name: p.name, attempts: sorted.length, avgScore, trend,
      weakTopics, atRisk: reasons.length > 0, reasons
    };
  });

  const participated = studentRows.filter((s) => s.attempts > 0).length;
  const participationRate = pct(participated, students.length);
  const classAvg = avgOf(studentRows.filter((s) => s.avgScore !== null).map((s) => s.avgScore));
  const atRisk = studentRows.filter((s) => s.atRisk);

  // Histogram of each student's average score, in 5 buckets of 20 points.
  const scoreDistribution = ['0-20', '21-40', '41-60', '61-80', '81-100'].map((range) => ({ range, count: 0 }));
  for (const s of studentRows) {
    if (s.avgScore !== null) {
      scoreDistribution[Math.floor((Math.max(s.avgScore, 1) - 1) / 20)].count += 1;
    }
  }

  const findings = [];
  const add = (severity, title, detail, action) => findings.push({ severity, title, detail, action });

  if (students.length && participationRate < 70) {
    add('HIGH', 'Low participation',
      `Only ${participated} of ${students.length} students have attempted a quiz.`,
      'Remind students to attempt the published quizzes.');
  }
  for (const t of topicRows.filter((x) => x.total >= 5 && x.accuracy < WEAK)) {
    add('HIGH', `Class is struggling with ${t.topic}`,
      `${t.accuracy}% accuracy across ${t.total} answers.`,
      `Reteach ${t.topic} before the next quiz.`);
  }
  for (const t of topicRows.filter((x) => x.total >= 5 && x.confidentWrongRate >= 25)) {
    add('HIGH', `Possible shared misconception in ${t.topic}`,
      `${t.confidentWrongRate}% of answers were wrong but marked high confidence.`,
      'Address the misconception directly and review the most-missed question.');
  }
  for (const q of questionRows.slice(0, 3)) {
    add('MEDIUM', `Most-missed question: "${short(q.prompt)}"`,
      `${q.wrongRate}% answered wrongly${q.commonWrongAnswer ? `; most common wrong answer: "${short(q.commonWrongAnswer, 40)}"` : ''}.`,
      'Walk through this question in class.');
  }
  if (atRisk.length) {
    add('HIGH', `${atRisk.length} student${atRisk.length > 1 ? 's' : ''} need attention`,
      atRisk.map((s) => `${s.name} (${s.reasons.join('; ')})`).join(' | '),
      'Check in with them and assign revision quizzes on their weak topics.');
  }
  for (const t of topicRows.filter((x) => x.total >= 5 && x.accuracy >= STRONG)) {
    add('INFO', `Strong understanding of ${t.topic}`, `${t.accuracy}% accuracy.`, 'Move on or extend with harder questions.');
  }
  const order = { HIGH: 0, MEDIUM: 1, INFO: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const weakest = topicRows[0];
  const summaryText = [
    `${classroom.name}: ${participated} of ${students.length} students have attempted a quiz`,
    classAvg === null ? 'and there is not enough data for an average yet.' : `with a class average of ${classAvg}%.`,
    weakest && weakest.total >= 5 ? `The weakest topic is ${weakest.topic} (${weakest.accuracy}%).` : '',
    atRisk.length ? `${atRisk.length} student(s) are flagged as at risk.` : 'No students are flagged as at risk.'
  ].filter(Boolean).join(' ');

  return {
    classroom: { id: classroom.id, name: classroom.name },
    generatedAt: now.toISOString(),
    overview: { students: students.length, participated, participationRate, classAverage: classAvg },
    scoreDistribution,
    summaryText,
    findings,
    topics: topicRows,
    mostMissedQuestions: questionRows,
    students: studentRows
  };
}

module.exports = { buildClassroomReport };
