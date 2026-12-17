import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import Markdown from './markdown.jsx';

const LETTERS = ['A', 'B', 'C', 'D'];

function scoreOf(quiz, answers) {
  let correct = 0;
  quiz.questions.forEach((q, i) => { if (answers[i] === q.correctIndex) correct += 1; });
  return correct;
}

export function QuizSummary({ quiz }) {
  const answers = quiz.progress?.answers || {};
  const total = quiz.questions.length;
  const correct = scoreOf(quiz, answers);
  return <div className="quizDoneNote">
    <span className="quizDoneBadge"><Check size={14} /> Kuis selesai</span>
    <b>{quiz.title || 'Kuis'}</b>
    <span className="mut">Skor {correct}/{total} · jawaban sudah terkunci</span>
  </div>;
}

export default function QuizCard({ quiz, onProgress, onComplete }) {
  const total = quiz.questions.length;
  const savedAnswers = quiz.progress?.answers || {};
  const savedIndex = Math.min(Number(quiz.progress?.index ?? 0) || 0, total - 1);
  const [answers, setAnswers] = useState(savedAnswers);
  const [index, setIndex] = useState(savedIndex);
  const [showResult, setShowResult] = useState(Boolean(quiz.done));
  const [collapsed, setCollapsed] = useState(Boolean(quiz.done));
  const startedAt = useRef(Date.now());

  const q = quiz.questions[index];
  const answeredHere = answers[index] !== undefined;
  const correct = useMemo(() => scoreOf(quiz, answers), [answers, quiz]);

  function choose(optionIndex) {
    if (quiz.done || answers[index] !== undefined) return; // one answer per question, forever
    const next = { ...answers, [index]: optionIndex };
    setAnswers(next);
    onProgress && onProgress(quiz, next, index);
  }

  function nextQuestion() {
    if (index < total - 1) {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      onProgress && onProgress(quiz, answers, nextIndex);
    } else {
      setShowResult(true);
      onComplete && onComplete(quiz, answers, Date.now() - startedAt.current);
    }
  }

  if (collapsed && quiz.done) {
    return <div className="quizCard done">
      <QuizSummary quiz={quiz} />
      <button type="button" className="ghostBtn" onClick={() => setCollapsed(false)}>Lihat pembahasan</button>
    </div>;
  }

  if (showResult) {
    return <div className="quizCard resultSlide">
      <div className="quizHead">
        <div>
          <div className="eyebrow">Hasil kuis</div>
          <h3>{quiz.title || 'Kuis'}</h3>
        </div>
        <div className="scoreRing" aria-label={'Skor ' + correct + ' dari ' + total}>
          <b>{correct}</b><span>/{total}</span>
        </div>
      </div>
      <div className="scoreBar"><span style={{ width: Math.round((correct / total) * 100) + '%' }} /></div>
      <p className="mut">
        {correct === total ? 'Sempurna! Semua jawaban benar.' :
          correct / total >= 0.6 ? 'Bagus. Pelajari pembahasan soal yang belum tepat di bawah.' :
            'Masih ada beberapa konsep yang perlu diulang. Baca pembahasannya, lalu minta tutor menjelaskan ulang.'}
        {' '}Skor: {Math.round((correct / total) * 100)}%.
      </p>
      <div className="analysisList">
        {quiz.questions.map((item, i) => {
          const picked = answers[i];
          const ok = picked === item.correctIndex;
          return <div key={i} className={'analysisItem ' + (ok ? 'ok' : 'bad')}>
            <div className="analysisTop">
              <span className={'analysisIcon ' + (ok ? 'ok' : 'bad')}>{ok ? <Check size={14} /> : <X size={14} />}</span>
              <b>{i + 1}. {item.question}</b>
            </div>
            <div className="analysisMeta">
              <span>Jawabanmu: <b>{picked != null ? LETTERS[picked] + '. ' + item.options[picked] : '—'}</b></span>
              {!ok && <span>Jawaban benar: <b>{LETTERS[item.correctIndex]}. {item.options[item.correctIndex]}</b></span>}
            </div>
            {item.explanation && <Markdown className="analysisExpl" text={item.explanation} />}
          </div>;
        })}
      </div>
      <div className="quizActions">
        <button type="button" className="primary" onClick={() => setCollapsed(true)}>Tutup</button>
        <span className="mut">Nilai sudah tersimpan ke progres. Kuis ini terkunci dan tidak bisa dijawab ulang.</span>
      </div>
    </div>;
  }

  const picked = answers[index];
  const answered = picked !== undefined;
  const isCorrect = answered && picked === q.correctIndex;
  const isLast = index === total - 1;

  return <div className="quizCard slide">
    <div className="quizTopLine">
      <div className="quizDots" aria-hidden="true">
        {quiz.questions.map((_, i) => <span key={i} className={i === index ? 'on' : (answers[i] !== undefined ? 'done' : '')} />)}
      </div>
      <span className="mut">Pertanyaan {index + 1} dari {total}</span>
    </div>
    <h3 className="quizQuestion">{q.question}</h3>
    <div className="quizOptions">
      {q.options.map((opt, oi) => {
        let cls = 'quizOption';
        if (answered && oi === q.correctIndex) cls += ' correct';
        else if (answered && oi === picked) cls += ' wrong';
        else if (answered) cls += ' dim';
        return <button key={oi} type="button" className={cls} onClick={() => choose(oi)} disabled={answered || quiz.done} aria-pressed={picked === oi}>
          <span className="optLetter">{LETTERS[oi]}</span>
          <span className="optText">{opt}</span>
          {answered && oi === q.correctIndex && <Check size={17} />}
          {answered && oi === picked && oi !== q.correctIndex && <X size={17} />}
        </button>;
      })}
    </div>
    {answered && <div className={'quizFeedback ' + (isCorrect ? 'ok' : 'bad')}>
      <div className="feedbackTitle">{isCorrect ? <><Check size={15} /> Benar</> : <><X size={15} /> Kurang tepat</>}</div>
      {!isCorrect && <p className="feedbackAnswer">Jawaban benar: <b>{LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}</b></p>}
      {q.explanation && <Markdown text={q.explanation} />}
    </div>}
    {answered && <div className="quizActions">
      <button type="button" className="primary" onClick={nextQuestion}>
        {isLast ? 'Lihat hasil' : 'Pertanyaan berikutnya'} <ArrowRight size={16} />
      </button>
      <span className="mut">Jawaban terkunci dan tidak bisa diubah.</span>
    </div>}
  </div>;
}
