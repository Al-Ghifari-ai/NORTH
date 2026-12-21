import React, { useState, useEffect } from 'react';
import { Check, X, ArrowRight, Lock, Sparkles } from 'lucide-react';
import { t } from './i18n.js';

const LETTERS = ['A', 'B', 'C', 'D'];

// v0.6.6.1 — confetti burst kecil saat skor kuis >= 80%
const CONFETTI_BURST = [
  { x: -180, y: -40, r: -160, d: 0, c: '#f59e0b' },
  { x: -120, y: -140, r: 90, d: 20, c: '#3b82f6' },
  { x: -60, y: -190, r: 140, d: 40, c: '#10b981' },
  { x: 0, y: -210, r: -70, d: 10, c: '#ec4899' },
  { x: 60, y: -190, r: 200, d: 35, c: '#8b5cf6' },
  { x: 120, y: -140, r: -110, d: 15, c: '#f59e0b' },
  { x: 180, y: -40, r: 170, d: 25, c: '#3b82f6' },
  { x: -200, y: 20, r: 60, d: 60, c: '#10b981' },
  { x: 200, y: 20, r: -40, d: 55, c: '#ec4899' },
  { x: -150, y: 90, r: 120, d: 80, c: '#8b5cf6' },
  { x: 150, y: 90, r: -150, d: 70, c: '#f59e0b' },
  { x: -90, y: 120, r: -30, d: 95, c: '#3b82f6' },
  { x: 90, y: 120, r: 30, d: 90, c: '#10b981' },
  { x: -30, y: 140, r: 260, d: 110, c: '#ec4899' },
  { x: 30, y: 145, r: -240, d: 100, c: '#8b5cf6' },
  { x: -230, y: -90, r: 40, d: 45, c: '#f59e0b' },
  { x: 230, y: -90, r: -50, d: 50, c: '#3b82f6' },
  { x: 0, y: -260, r: 180, d: 5, c: '#10b981' },
];

export default function QuizCard({ quiz, lang = 'id', savedResult = null, onComplete }) {
  const questions = quiz?.questions || [];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState(savedResult?.answers || []);
  const [score, setScore] = useState(savedResult?.score || 0);
  const [finished, setFinished] = useState(Boolean(savedResult?.finished));
  const [shownScore, setShownScore] = useState(() =>
    savedResult?.finished ? savedResult?.score ?? 0 : 0
  );

  // v0.6.6.1 — skor hasil kuis naik (count-up) + spring feel
  useEffect(() => {
    if (!finished) {
      setShownScore(0);
      return undefined;
    }
    const target = typeof savedResult?.score === 'number' ? savedResult.score : score;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setShownScore(target);
      return undefined;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 760;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShownScore(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setShownScore(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [finished, savedResult?.score, score]);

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
        {pct >= 80 && (
          <div className="quiz-confetti-layer" aria-hidden="true">
            {CONFETTI_BURST.map((c, i) => (
              <span
                key={i}
                className="quiz-confetti-piece"
                style={{
                  '--cx': `${c.x}px`,
                  '--cy': `${c.y}px`,
                  '--cr': `${c.r}deg`,
                  '--cd': `${c.d}ms`,
                  background: c.c,
                }}
              />
            ))}
          </div>
        )}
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
            {Math.round(shownScore)} {t(lang, 'ofText')} {questions.length} ({Math.round((shownScore / Math.max(1, questions.length)) * 100)}%)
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
