// Topics supply stable core keys and ordered follow-ups. Decision-making never
// uses a later correction as evidence of an independent first answer.
const attempted = r => !!r && (r.first != null || r.seen === true || typeof r.correct === "boolean");
const independent = r => r?.first?.correct === true && r.first.afterHint === false;
const variantKey = (item, variant) => item.key + "/variant/" + (variant + 1);
const roundKey = (topic, round) => "assessment/" + topic.id + "/round/" + round;

export function numericAnswer(value, unit = "") {
  let raw = String(value ?? "").trim();
  if (unit && raw.endsWith(unit)) raw = raw.slice(0, -unit.length).trim();
  raw = raw.replace(/^−/, "-");
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) return NaN;
  const number = Number(raw);
  return Number.isFinite(number) ? number : NaN;
}

export function gradeAnswer(question, value) {
  const [, options, answer, , absoluteTolerance] = question;
  if (Array.isArray(options)) return String(value ?? "").trim() === String(answer);
  const tolerance = Number.isFinite(absoluteTolerance) && absoluteTolerance >= 0
    ? absoluteTolerance : Math.max(1e-6, Math.abs(answer) * 0.005);
  return Math.abs(numericAnswer(value, options) - answer) <= tolerance;
}

export function submitAssessment(record, question, value) {
  const correct = gradeAnswer(question, value);
  // Old entries lacking first-answer evidence cannot acquire it by resubmitting.
  const exposed = !!record.seen || typeof record.correct === "boolean";
  record.first ??= { value, correct, afterHint: exposed };
  Object.assign(record, { draft: value, correct, mark: "submit", visible: true });
}
export function peekAssessment(record) {
  Object.assign(record, { seen: true, mark: "peek", visible: true });
}

export function assessmentStatus(records, topic) {
  const evidence = topic.items.map(item => {
    if (independent(records[item.key])) return "core";
    if (item.variants.some((_, i) => independent(records[variantKey(item, i)]))) return "variant";
    return attempted(records[item.key]) ? "review" : "unanswered";
  });
  const verified = evidence.filter(x => x === "core" || x === "variant").length;
  return { evidence, verified, mastered: verified === topic.items.length };
}

export function assessmentRound(records, topic) {
  const core = topic.items.map((item, index) => ({...item, index, variant: -1, round: 1}));
  const status = assessmentStatus(records, topic);
  const history = [...core];
  const candidates = core.filter(item => attempted(records[item.key]) && !independent(records[item.key]))
    .map(item => ({ item, next: 0 }));
  let number = 1;
  // Fix the first remedial set after all core tasks have an outcome; drafts
  // alone do not count. Rebuild later rounds solely from durable evidence.
  if (!core.every(item => attempted(records[item.key]))) {
    return { number, entries: core, history, status, nextRound: false, exhausted: false };
  }
  while (true) {
    // Give each missed core one new task before anyone receives a second.
    candidates.sort((a,b) => a.next-b.next || a.item.index-b.item.index);
    const selected = candidates.slice(0, 2);
    const extra = selected.map(({item, next}) => ({
      index: item.index, variant: next, round: number, role: item.role,
      key: variantKey(item, next), question: item.variants[next],
    }));
    history.push(...extra);
    const entries = number === 1 ? [...core, ...extra] : extra;
    if (extra.some(item => !attempted(records[item.key]))) {
      return { number, entries, history, status, nextRound: false, exhausted: false };
    }
    for (const candidate of selected) {
      const solved = independent(records[variantKey(candidate.item, candidate.next)]);
      candidate.next++;
      if (solved || candidate.next >= candidate.item.variants.length) candidates.splice(candidates.indexOf(candidate), 1);
    }
    const nextRound = candidates.length > 0;
    if (!nextRound || !records[roundKey(topic, number + 1)]?.started) {
      return { number, entries, history, status, nextRound, exhausted: !status.mastered && !nextRound };
    }
    number++;
  }
}

export function startNextRound(records, topic) {
  const round = assessmentRound(records, topic);
  if (!round.nextRound) return false;
  records[roundKey(topic, round.number + 1)] = { started: true };
  return true;
}
