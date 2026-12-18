import React, { useState } from 'react';
import { Check, X, ArrowRight, Lock, Sparkles } from 'lucide-react';
import { t } from './i18n.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function QuizCard({ quiz, lang = 'id', savedResult = null, onComplete }) {
  const questions = quiz?.questions || [];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState(savedResult?.answers || []);
  const [score, setScore] = useState(savedResult?.score || 0);
  const [finished, setFinished] = useState(Boolean(savedResult?.finished));

  if (!questions.length) return null;

  const current = questions[index];
  const isAnswered = selected !== null;
  const isCorrect = isAnswered && selected === current.correctIndex;

  function handleSelect(optIdx) {
    if (isAnswered || finished) return;
    setSelected(optIdx);
    const nextAnswers = [...answers];
    nextAnswers[index] = optIdx;
    setAnswers(nextAnswers);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  }

  function handleNext() {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setSelected(null);
    } else {
      const finalAnswers = [...answers];
      const finalScore = questions.reduce(
        (acc, q, idx) => acc + (finalAnswers[idx] === q.correctIndex ? 1 : 0),
        0
      );
      setScore(finalScore);
      setFinished(true);
      onComplete?.({
        topic: quiz.topic,
        correct: finalScore,
        total: questions.length,
        answers: finalAnswers,
        finished: true,
      });
    }
  }

  if (finished) {
    const finalAnswers = savedResult?.answers?.length ? savedResult.answers : answers;
    const finalScore =
      typeof savedResult?.score === 'number' ? savedResult.score : score;
    const pct = Math.round((finalScore / questions.length) * 100);
    const praise =
      pct >= 85
        ? t(lang, 'quizPraiseGreat')
        : pct >= 60
          ? t(lang, 'quizPraiseGood')
          : t(lang, 'quizPraiseKeepGoing');

    return (
      <div className="quiz-card quiz-result-card anim-panel-playful">
        <div className="quiz-progress-row">
          <div className="quiz-segments">
            {questions.map((q, i) => {
              const ok = finalAnswers[i] === q.correctIndex;
              return (
                <span
                  key={i}
                  className={`quiz-seg active ${ok ? 'seg-ok' : 'seg-err'}`}
                />
              );
            })}
          </div>
          <span className="quiz-locked-tag">
            <Lock size={11} />
            <span>{t(lang, 'quizLockedBadge')}</span>
          </span>
        </div>

        <div className="quiz-praise-header">
          <span className={`quiz-praise-pill ${pct >= 85 ? 'great' : pct >= 60 ? 'good' : 'keep'}`}>
            <Sparkles size={13} />
            <span>{praise}</span>
          </span>
          <h2 className="quiz-question quiz-score-heading">
            {finalScore} {t(lang, 'ofText')} {questions.length} ({pct}%)
          </h2>
          <p className="quiz-summary-text">
            {pct >= 70 ? t(lang, 'quizStrengthGood') : t(lang, 'quizStrengthReview')}
          </p>
        </div>

        <div className="quiz-analysis-section">
          <div className="quiz-analysis-title">{t(lang, 'quizAnalysisTitle')}</div>
          <div className="quiz-analysis-list">
            {questions.map((q, i) => {
              const userIdx = finalAnswers[i];
              const ok = userIdx === q.correctIndex;
              const userText =
                typeof userIdx === 'number' && q.options[userIdx] !== undefined
                  ? `${LETTERS[userIdx] || userIdx + 1}. ${q.options[userIdx]}`
                  : '-';
              const rightText = `${LETTERS[q.correctIndex] || q.correctIndex + 1}. ${q.options[q.correctIndex]}`;
              return (
                <div
                  key={i}
                  className={`quiz-analysis-item ${ok ? 'is-ok' : 'is-err'}`}
                  style={{ animationDelay: `${i * 55}ms` }}
                >
                  <div className="quiz-analysis-qrow">
                    <span className={`quiz-analysis-badge ${ok ? 'ok' : 'err'}`}>
                      {ok ? <Check size={12} strokeWidth={2.6} /> : <X size={12} strokeWidth={2.6} />}
                    </span>
                    <span className="quiz-analysis-qtext">{i + 1}. {q.question}</span>
                  </div>
                  <div className="quiz-analysis-meta">
                    <div>
                      <strong>{t(lang, 'quizYourAnswer')}:</strong> {userText}
                    </div>
                    {!ok && (
                      <div className="quiz-analysis-right">
                        <strong>{t(lang, 'quizCorrectAnswer')}:</strong> {rightText}
                      </div>
                    )}
                    {q.explanation && (
                      <div className="quiz-analysis-exp">{q.explanation}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div key={index} className="quiz-card anim-panel-playful">
      <div className="quiz-progress-row">
        <div className="quiz-segments">
          {questions.map((_, i) => (
            <span key={i} className={`quiz-seg ${i <= index ? 'active' : ''}`} />
          ))}
        </div>
        <span className="quiz-counter">
          {t(lang, 'questionText')} {index + 1} {t(lang, 'ofText')} {questions.length}
        </span>
      </div>

      <h2 className="quiz-question">{current.question}</h2>

      <div className="quiz-options">
        {current.options.map((opt, idx) => {
          let stateClass = '';
          if (isAnswered) {
            if (idx === current.correctIndex) stateClass = 'is-correct anim-quiz-correct';
            else if (idx === selected) stateClass = 'is-wrong anim-quiz-wrong';
          }
          return (
            <button
              key={idx}
              type="button"
              style={{ animationDelay: `${idx * 55}ms` }}
              className={`quiz-option anim-quiz-opt ${stateClass}`}
              onClick={() => handleSelect(idx)}
              disabled={isAnswered}
            >
              <span className="quiz-opt-left">
                <span className="quiz-opt-letter">{LETTERS[idx] || idx + 1}</span>
                <span className="quiz-opt-text">{opt}</span>
              </span>
              {isAnswered && idx === current.correctIndex && (
                <Check size={17} className="quiz-opt-icon correct" />
              )}
              {isAnswered && idx === selected && idx !== current.correctIndex && (
                <X size={17} className="quiz-opt-icon wrong" />
              )}
            </button>
          );
        })}
      </div>

      {isAnswered && (
        <div className={`quiz-feedback anim-ai-rise ${isCorrect ? 'correct' : 'wrong'}`}>
          <div className="quiz-feedback-title">
            {isCorrect ? <Check size={15} /> : <X size={15} />}
            <span>{isCorrect ? t(lang, 'correct') : t(lang, 'incorrect')}</span>
          </div>
          <p className="quiz-feedback-body">{current.explanation}</p>
        </div>
      )}

      {isAnswered && (
        <div className="quiz-actions-row">
          <button type="button" className="btn-dark-solid" onClick={handleNext}>
            <span>
              {index + 1 < questions.length ? t(lang, 'nextQuestion') : t(lang, 'viewResults')}
            </span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
