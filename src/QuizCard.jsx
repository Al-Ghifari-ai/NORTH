import React, { useState } from 'react';
import { Check, X, ArrowRight, RotateCcw } from 'lucide-react';
import { t } from './i18n.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export default function QuizCard({ quiz, lang = 'id', onComplete, onRestart }) {
  const questions = quiz?.questions || [];
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!questions.length) return null;

  const current = questions[index];
  const isAnswered = selected !== null;
  const isCorrect = isAnswered && selected === current.correctIndex;

  function handleSelect(optIdx) {
    if (isAnswered) return;
    setSelected(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  }

  function handleNext() {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setSelected(null);
    } else {
      setFinished(true);
      onComplete?.({
        topic: quiz.topic,
        correct: score,
        total: questions.length,
      });
    }
  }

  function handleRetry() {
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
    onRestart?.();
  }

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="quiz-card anim-card-scale-in">
        <div className="quiz-progress-row">
          <div className="quiz-segments">
            {questions.map((_, i) => (
              <span key={i} className="quiz-seg active" />
            ))}
          </div>
          <span className="quiz-counter">100%</span>
        </div>

        <h2 className="quiz-question">
          {score} {t(lang, 'ofText')} {questions.length} ({pct}%)
        </h2>
        <p className="quiz-summary-text">
          {pct >= 80
            ? 'Pemahamanmu sudah kuat di topik ini. Lanjut ke konsep berikutnya atau uji dengan soal lebih menantang.'
            : 'Sudah bagus sebagai pijakan awal. Coba ulangi bagian yang belum tepat supaya makin mantap.'}
        </p>

        <div className="quiz-actions-row">
          <button type="button" className="btn-dark-solid" onClick={handleRetry}>
            <RotateCcw size={15} />
            <span>{t(lang, 'retryQuiz')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div key={index} className="quiz-card anim-card-scale-in">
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
