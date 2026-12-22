import React, { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  RotateCw,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  Brain,
  Keyboard,
  X,
} from 'lucide-react';

const GUIDE_SEEN_KEY = 'north_fc_guide_seen_v075';

function stripMarkdown(text) {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s*/gm, '')
    .trim();
}

/**
 * Spaced Repetition (SM-2) Flashcards View for NORTH v0.7.5.
 * Includes high-contrast Liquid Glass styling, keyboard shortcuts, and a clean first-open guide popup.
 */
export default function FlashcardsView({
  cards = [],
  onReviewCard,
  onAddCard,
  onDeleteCard,
  activeTopic = '',
}) {
  const [mode, setMode] = useState('review'); // 'review' | 'manage'
  const [flipped, setFlipped] = useState(false);
  const [frontDraft, setFrontDraft] = useState('');
  const [backDraft, setBackDraft] = useState('');
  const [topicDraft, setTopicDraft] = useState(activeTopic || '');
  const [showGuide, setShowGuide] = useState(() => {
    try {
      return !localStorage.getItem(GUIDE_SEEN_KEY);
    } catch {
      return false;
    }
  });

  const now = Date.now();
  const dueCards = cards.filter((c) => !c.nextReviewAt || c.nextReviewAt <= now);
  const currentCard = dueCards[0] || null;

  function dismissGuide() {
    setShowGuide(false);
    try {
      localStorage.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // ignore
    }
  }

  function handleRate(quality) {
    if (!currentCard) return;
    onReviewCard(currentCard.id, quality);
    setFlipped(false);
  }

  // Keyboard shortcuts during review: Space to flip, 1-4 to rate when flipped
  useEffect(() => {
    if (mode !== 'review' || !currentCard || showGuide) return;
    const onKey = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped) {
        if (e.key === '1') handleRate(1);
        else if (e.key === '2') handleRate(3);
        else if (e.key === '3') handleRate(4);
        else if (e.key === '4') handleRate(5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, currentCard, flipped, showGuide]);

  function handleCreate(e) {
    e.preventDefault();
    if (!frontDraft.trim() || !backDraft.trim()) return;
    onAddCard({
      front: frontDraft.trim(),
      back: backDraft.trim(),
      topic: topicDraft.trim() || activeTopic || 'Umum',
    });
    setFrontDraft('');
    setBackDraft('');
  }

  return (
    <div className="fc-view">
      <div className="fc-shell">
        <div className="fc-header">
          <div>
            <h2 className="fc-title">Flashcards &amp; Spaced Repetition</h2>
            <p className="fc-sub">
              {dueCards.length > 0
                ? `${dueCards.length} kartu siap diulas hari ini · Total ${cards.length} kartu`
                : `Semua kartu sudah tuntas hari ini · Total ${cards.length} kartu tersimpan`}
            </p>
          </div>
          <div className="fc-header-right">
            <button
              type="button"
              className="fc-help-btn"
              onClick={() => setShowGuide(true)}
              title="Panduan singkat Flashcards"
              aria-label="Panduan singkat Flashcards"
            >
              <HelpCircle size={15} />
            </button>
            <div className="fc-seg">
              <button
                type="button"
                className={`fc-seg-btn ${mode === 'review' ? 'active' : ''}`}
                onClick={() => setMode('review')}
              >
                Ulas ({dueCards.length})
              </button>
              <button
                type="button"
                className={`fc-seg-btn ${mode === 'manage' ? 'active' : ''}`}
                onClick={() => setMode('manage')}
              >
                Kelola ({cards.length})
              </button>
            </div>
          </div>
        </div>

        {mode === 'review' ? (
          currentCard ? (
            <div className="fc-stage">
              <div className="fc-topic-meta">
                <span className="fc-topic-pill">{currentCard.topic || 'Umum'}</span>
                <span>
                  Tersisa {dueCards.length} kartu · Interval {currentCard.intervalDays || 1} hari
                </span>
              </div>

              <div
                className={`fc-card-3d ${flipped ? 'is-flipped' : ''}`}
                onClick={() => setFlipped((f) => !f)}
                role="button"
                tabIndex={0}
              >
                <div className="fc-card-face fc-card-front">
                  <div className="fc-face-kicker">Pertanyaan</div>
                  <div className="fc-face-text">{stripMarkdown(currentCard.front)}</div>
                  <div className="fc-flip-hint">
                    <RotateCw size={13} />
                    <span>Klik kartu atau tekan Spasi untuk melihat jawaban</span>
                  </div>
                </div>
                <div className="fc-card-face fc-card-back">
                  <div className="fc-face-kicker">Jawaban</div>
                  <div className="fc-face-text">{stripMarkdown(currentCard.back)}</div>
                  <div className="fc-flip-hint">
                    <span>Nilai ingatanmu di bawah (tombol 1–4)</span>
                  </div>
                </div>
              </div>

              {flipped && (
                <div className="fc-rating-row">
                  <button type="button" className="fc-rate-btn again" onClick={() => handleRate(1)}>
                    <strong>1 · Ulangi</strong>
                    <span>Hari ini</span>
                  </button>
                  <button type="button" className="fc-rate-btn hard" onClick={() => handleRate(3)}>
                    <strong>2 · Sulit</strong>
                    <span>{Math.max(1, Math.round((currentCard.intervalDays || 1) * 1.2))} hari</span>
                  </button>
                  <button type="button" className="fc-rate-btn good" onClick={() => handleRate(4)}>
                    <strong>3 · Baik</strong>
                    <span>{Math.max(2, Math.round((currentCard.intervalDays || 1) * 2.2))} hari</span>
                  </button>
                  <button type="button" className="fc-rate-btn easy" onClick={() => handleRate(5)}>
                    <strong>4 · Mudah</strong>
                    <span>{Math.max(4, Math.round((currentCard.intervalDays || 1) * 3.2))} hari</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="fc-empty">
              <CheckCircle2 size={36} />
              <h3>{cards.length > 0 ? 'Semua ulasan hari ini selesai!' : 'Belum ada Flashcard'}</h3>
              <p>
                {cards.length > 0
                  ? 'Kartu akan muncul kembali otomatis tepat sebelum kamu lupa berdasarkan jadwal Spaced Repetition.'
                  : 'Klik ikon Flashcard di bawah jawaban AI untuk membuat kartu belajar otomatis, atau tambahkan manual di tab Kelola.'}
              </p>
              <button type="button" className="fc-submit-btn" onClick={() => setMode('manage')}>
                <Plus size={14} />
                <span>Tambah Kartu Manual</span>
              </button>
            </div>
          )
        ) : (
          <div className="fc-manage">
            <form className="fc-add-form" onSubmit={handleCreate}>
              <input
                type="text"
                className="fc-input"
                placeholder="Topik (misal: Psikologi)"
                value={topicDraft}
                onChange={(e) => setTopicDraft(e.target.value)}
              />
              <input
                type="text"
                className="fc-input"
                placeholder="Pertanyaan atau konsep di depan kartu…"
                value={frontDraft}
                onChange={(e) => setFrontDraft(e.target.value)}
              />
              <textarea
                className="fc-textarea"
                rows={2}
                placeholder="Jawaban singkat & jelas di belakang kartu…"
                value={backDraft}
                onChange={(e) => setBackDraft(e.target.value)}
              />
              <button
                type="submit"
                className="fc-submit-btn"
                disabled={!frontDraft.trim() || !backDraft.trim()}
              >
                <Plus size={14} />
                <span>Simpan Flashcard</span>
              </button>
            </form>

            <div className="fc-list">
              {cards.length === 0 ? (
                <div className="fc-list-empty">
                  <Layers size={18} />
                  <span>Belum ada kartu tersimpan.</span>
                </div>
              ) : (
                cards.map((c) => (
                  <div key={c.id} className="fc-list-item">
                    <div className="fc-list-body">
                      <div className="fc-list-topic">{c.topic || 'Umum'}</div>
                      <div className="fc-list-q">{stripMarkdown(c.front)}</div>
                      <div className="fc-list-a">{stripMarkdown(c.back)}</div>
                    </div>
                    <button
                      type="button"
                      className="fc-del-btn"
                      onClick={() => onDeleteCard(c.id)}
                      title="Hapus kartu"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Liquid Glass Guide Popup (styled like NORTH What's New update modal) */}
      {showGuide && (
        <div className="fc-guide-backdrop" onClick={dismissGuide}>
          <div
            className="fc-guide-modal anim-panel-playful"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Panduan Singkat Flashcards"
          >
            <div className="fc-guide-top">
              <span className="fc-guide-badge">Panduan Singkat</span>
              <button
                type="button"
                className="focus-close-btn"
                onClick={dismissGuide}
                aria-label="Tutup panduan"
              >
                <X size={15} />
              </button>
            </div>

            <h3 className="fc-guide-title">Flashcards &amp; Spaced Repetition</h3>
            <p className="fc-guide-sub">
              Cara tercepat mengunci materi ke ingatan jangka panjang tanpa menghafal berulang-ulang.
            </p>

            <div className="fc-guide-items">
              <div className="fc-guide-item">
                <div className="fc-guide-ico">
                  <Brain size={15} />
                </div>
                <p>
                  <strong>Jadwal Ulang Otomatis:</strong> Nilai tiap kartu (<em>Ulangi, Sulit, Baik, Mudah</em>) agar kartu muncul lagi tepat sebelum kamu lupa.
                </p>
              </div>
              <div className="fc-guide-item">
                <div className="fc-guide-ico">
                  <Sparkles size={15} />
                </div>
                <p>
                  <strong>1-Klik dari Chat atau Manual:</strong> Tekan ikon tumpukan kartu di bawah jawaban AI untuk membuat kartu otomatis, atau tambah manual di tab <strong>Kelola</strong>.
                </p>
              </div>
              <div className="fc-guide-item">
                <div className="fc-guide-ico">
                  <Keyboard size={15} />
                </div>
                <p>
                  <strong>Latihan Cepat:</strong> Klik kartu atau tekan <code>Spasi</code> untuk membalik jawaban, lalu tekan tombol <code>1</code>–<code>4</code> untuk menilai.
                </p>
              </div>
            </div>

            <button type="button" className="fc-guide-cta" onClick={dismissGuide}>
              <span>Mengerti, Mulai Belajar →</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
