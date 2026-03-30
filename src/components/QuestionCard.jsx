"use client";

import React from "react";

export default function QuestionCard({
  question,
  num,
  isHtmlMode,
  optionPairs = [],
  chosen,
  correctLetter,
  isCorrect,
  reviewMode,
  quizFinished,
  onOptionChange,
  SmartMathHtml,
  RawHtml,
  normalizeImagePath,
}) {
  const showColors = reviewMode || quizFinished;

  return (
    <div className="mb-4 p-4 border rounded bg-white dark:bg-gray-800">
      <p className="font-medium mb-2">
        {`${num}. `}
        {isHtmlMode ? (
          <RawHtml html={question.questionHtml} />
        ) : (
          <SmartMathHtml value={question.question} />
        )}
      </p>

      {question.image && (
        <div className="mb-2">
          <img
            src={normalizeImagePath(question.image)}
            alt={`Question ${num}`}
            className="max-h-48 rounded border"
            onError={(e) => {
              e.currentTarget.style.opacity = 0.4;
              e.currentTarget.title = `Image not found: ${question.image}`;
            }}
          />
        </div>
      )}

      <div className="mt-2 space-y-1">
        {optionPairs.map(([letter, content]) => {
          const picked = chosen === letter;
          const base = "block cursor-pointer px-2 py-1 rounded border";
          const normal = "border-gray-300";
          const correctCls = "border-green-600 bg-green-50 dark:bg-green-900/20";
          const wrongCls = "border-red-600 bg-red-50 dark:bg-red-900/20";

          let cls = `${base} ${normal}`;
          if (showColors && letter === correctLetter) cls = `${base} ${correctCls}`;
          if (showColors && picked && letter !== correctLetter) cls = `${base} ${wrongCls}`;

          return (
            <label key={letter} className={cls}>
              <input
                type="radio"
                name={`q${num}`}
                value={letter}
                checked={picked || false}
                onChange={() => onOptionChange(num, letter)}
                className="mr-2"
                disabled={quizFinished}
              />
              {letter}.{" "}
              {isHtmlMode ? (
                <RawHtml html={content} />
              ) : (
                <SmartMathHtml value={content} />
              )}
            </label>
          );
        })}
      </div>

      {(reviewMode || quizFinished) && (
        <div className="mt-3 text-sm">
          <p
            className={`font-semibold ${
              isCorrect ? "text-green-700" : "text-red-600"
            }`}
          >
            {isCorrect ? "✅ Correct" : `❌ Incorrect (Answer: ${correctLetter ?? "?"})`}
          </p>

          <div className="mt-1 text-gray-700 dark:text-gray-300">
            <span className="font-medium">Explanation:</span>{" "}
            {isHtmlMode ? (
              question.solutionHtml ? (
                <RawHtml html={question.solutionHtml} />
              ) : (
                "No explanation provided for this question."
              )
            ) : question.explanation ? (
              <SmartMathHtml value={question.explanation} />
            ) : (
              "No explanation provided for this question."
            )}
          </div>
        </div>
      )}
    </div>
  );
}