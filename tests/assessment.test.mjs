import test from "node:test";
import assert from "node:assert/strict";
import { lessons } from "../course.mjs";
import { assessmentTopic, assessmentTopics } from "../assessment/chapter3.mjs";
import { assessmentRound, assessmentStatus, startNextRound, submitAssessment, peekAssessment, gradeAnswer } from "../assessment/engine.mjs";

test("24 个知识点各含三项能力、三道核心题与对应的两种未见变式，保留 49 道旧题及版本", () => {
  const prompts = new Set();
  const previousVersions = new Set(["gravity/0", "contact/0", "static/1", "split/0", "zero/1"]);
  let retained = 0;
  assert.equal(assessmentTopics.length, 24);
  for (const lesson of lessons) {
    const topic = assessmentTopic(lesson.id);
    assert.equal(topic.items.length, 3);
    assert.equal(new Set(topic.items.map(item => item.role)).size, 3);
    for (const [index,item] of topic.items.entries()) {
      const oldKey = lesson.id + "/" + index;
      assert.equal(item.key, previousVersions.has(oldKey) ? oldKey + "/v2" : oldKey);
      if (index < lesson.questions.length) {
        assert.deepEqual(item.question, lesson.questions[index]);
        retained++;
      }
      assert.equal(item.variants.length, 2);
      for (const question of [item.question,...item.variants]) {
        const [prompt,opts,answer,why,source] = question;
        assert.ok(prompt.length > 10 && why.length > 15 && source, item.key);
        assert.ok(!prompts.has(prompt), prompt);
        prompts.add(prompt);
        if (Array.isArray(opts)) {
          assert.equal(new Set(opts).size, opts.length);
          assert.ok(Number.isInteger(answer) && answer >= 0 && answer < opts.length);
        } else {
          assert.ok(Number.isFinite(answer) && opts.trim().length);
          assert.ok(gradeAnswer(question, answer + " " + opts), prompt);
        }
        assert.ok(gradeAnswer(question, String(answer)), prompt);
        for (const invalid of ["", " ", "NaN", "Infinity", "0x10"]) assert.equal(gradeAnswer(question, invalid), false);
      }
    }
  }
  assert.equal(retained, 49);
  assert.equal(prompts.size, 216);
});

const answer = (records, item, correct = true) => {
  const r = records[item.key] ??= {};
  const value = correct ? item.question[2] : 99999;
  submitAssessment(r, item.question, String(value));
};

test("旧草稿、退役题键和缺失首次证据的旧订正均不能误记独立掌握", () => {
  const topic = assessmentTopic("gravity");
  const [core1, core2, core3] = topic.items;
  const records = {
    "gravity/0": { first: { correct: true, afterHint: false } },
    [core1.key]: { draft: "0" },
    [core2.key]: { correct: true },
  };
  assert.deepEqual(assessmentStatus(records, topic).evidence, ["unanswered","review","unanswered"]);
  assert.equal(assessmentRound(records,topic).entries.length, 3);
  answer(records,core2);
  assert.equal(records[core2.key].first.afterHint, true);
  peekAssessment(records[core1.key]);
  answer(records,core1);
  answer(records,core3);
  assert.deepEqual(assessmentStatus(records, topic).evidence, ["review","review","core"]);
  const round = assessmentRound(records, topic);
  assert.deepEqual(round.entries.slice(3).map(x => x.index), [0,1]);
  assert.equal(startNextRound(records,topic), false);
  assert.deepEqual(assessmentRound(JSON.parse(JSON.stringify(records)),topic), round);
});

test("逐知识点覆盖首次答对、错后订正、先看解析，复测只算未见变式首答", () => {
  for (const topic of assessmentTopics) {
    for (let scenario = 0; scenario < 27; scenario++) {
      let records = {};
      const missed = [];
      topic.items.forEach((item,i) => {
        const action = Math.floor(scenario / 3**i) % 3;
        if (!action) { answer(records, item); return; }
        missed.push(i);
        if (action === 1) answer(records, item, false);
        else peekAssessment(records[item.key] = {});
        answer(records, item);
        assert.equal(records[item.key].correct, true);
      });
      let round = assessmentRound(records,topic);
      assert.equal(round.status.verified, 3-missed.length);
      assert.equal(round.entries.length, 3 + Math.min(2, missed.length));
      assert.deepEqual(round.entries.filter(x=>x.variant>=0).map(x=>x.index),missed.slice(0,2));
      for (const item of round.entries.filter(x=>x.variant>=0)) answer(records,item);
      round = assessmentRound(records,topic);
      if (missed.length === 3) {
        assert.equal(round.status.mastered,false);
        assert.equal(startNextRound(records,topic),true);
        records = structuredClone(records);
        round = assessmentRound(records,topic);
        assert.equal(round.number,2);
        assert.equal(round.entries.length,1);
        assert.equal(round.entries[0].index,2);
        answer(records,round.entries[0]);
      }
      assert.equal(assessmentStatus(records,topic).mastered,true);
      assert.equal(startNextRound(records,topic),false);
    }
  }
});

test("错过首个变式的能力换第二种新题，题源用完仍待复习，旧题始终可回看", () => {
  const topic = assessmentTopic("slide"), records = {};
  for (const item of topic.items) answer(records,item,false);
  let round = assessmentRound(records,topic);
  const used = new Set();
  while (true) {
    const fresh = round.entries.filter(item=>item.variant>=0);
    assert.ok(fresh.length <= 2);
    for (const item of fresh) {
      assert.ok(!used.has(item.key));
      used.add(item.key);
      peekAssessment(records[item.key] = {});
      answer(records,item);
      assert.equal(records[item.key].first.afterHint,true);
    }
    round = assessmentRound(records,topic);
    if (!startNextRound(records,topic)) break;
    round = assessmentRound(records,topic);
  }
  assert.equal(used.size,6);
  assert.equal(round.history.length,9);
  assert.equal(round.exhausted,true);
  assert.deepEqual(round.status.evidence,["review","review","review"]);
});
