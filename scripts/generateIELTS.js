import fs from "fs";
import path from "path";

const TOTAL_TESTS = 25;        // 25 tests
const QUESTIONS_PER_TEST = 40; // 40 questions each

function generatePassage(testNumber) {
  return {
    title: `Urban Environment Study ${testNumber}`,
    passage: `Cities around the world are experiencing increasing temperatures.
Urban development, reduced vegetation and human activities all contribute
to the urban heat island effect. Scientists and urban planners are studying
ways to reduce this problem through improved city design and environmental
planning.`
  };
}

function generateQuestion(number) {

  const questions = [
    "Cities are usually warmer than rural areas.",
    "Urban heat islands are caused only by buildings.",
    "Trees help reduce city temperatures.",
    "Urban planners are studying ways to cool cities.",
    "Vegetation can reduce urban temperatures."
  ];

  const q = questions[Math.floor(Math.random() * questions.length)];

  const answers = ["A", "B", "C"];

  return {
    number,
    question: q,
    options: {
      A: "TRUE",
      B: "FALSE",
      C: "NOT GIVEN",
      D: "-"
    },
    answer: answers[Math.floor(Math.random() * answers.length)],
    explanation: "Explanation generated for practice."
  };
}

function generateTest(testNumber) {

  const passage = generatePassage(testNumber);

  const questions = [];

  for (let i = 1; i <= QUESTIONS_PER_TEST; i++) {
    questions.push(generateQuestion(i));
  }

  const data = {
    passageTitle: passage.title,
    passage: passage.passage,
    questions
  };

  const outputPath = path.join(
    process.cwd(),
    "public",
    "data",
    `ielts-reading-${testNumber}.json`
  );

  fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));

  console.log("Generated:", outputPath);
}

for (let t = 1; t <= TOTAL_TESTS; t++) {
  generateTest(t);
}

console.log("All IELTS tests generated.");