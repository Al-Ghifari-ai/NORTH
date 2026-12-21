import React, { useState } from 'react';
import { Layers, Plus, Trash2, RotateCw, CheckCircle2 } from 'lucide-react';

/**
 * Spaced Repetition (SM-2) Flashcards View for NORTH v0.7.0.
 * Cards can be generated 1-click from any AI answer or added manually.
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

  const now = Date.now();
  const dueCards = cards.filter((c) => !c.nextReviewAt || c.nextReviewAt <= now);
  const currentCard = dueCards[0] || null;

  function handleRate(quality) {
    if (!currentCard) return;
    onReviewCard(currentCard.id, quality);
    setFlipped(false);
  }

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

        {mode === 'review' ? (
          currentCard ? (
            <div className="fc-stage">
              <div className="fc-topic-meta">
                <span>{currentCard.topic || 'Umum'}</span>
                <span>Interval: {currentCard.intervalDays || 1} hari</span>
              </div>

              <div
                className={`fc-card-3d ${flipped ? 'is-flipped' : ''}`}
                onClick={() => setFlipped((f) => !f)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setFlipped((f) => !f);
                  }
                }}
              >
                <div className="fc-card-face fc-card-front">
                  <div className="fc-face-kicker">Pertanyaan</div>
                  <div className="fc-face-text">{currentCard.front}</div>
                  <div className="fc-flip-hint">
                    <RotateCw size={13} />
                    <span>Klik kartu atau tekan Spasi untuk melihat jawaban</span>
                  </div>
                </div>
                <div className="fc-card-face fc-card-back">
                  <div className="fc-face-kicker">Jawaban</div>
                  <div className="fc-face-text">{currentCard.back}</div>
                </div>
              </div>

              {flipped && (
                <div className="fc-rating-row">
                  <button type="button" className="fc-rate-btn again" onClick={() => handleRate(1)}>
                    <strong>Ulangi</strong>
                    <span>Hari ini</span>
                  </button>
                  <button type="button" className="fc-rate-btn hard" onClick={() => handleRate(3)}>
                    <strong>Sulit</strong>
                    <span>{Math.max(1, Math.round((currentCard.intervalDays || 1) * 1.2))} hari</span>
                  </button>
                  <button type="button" className="fc-rate-btn good" onClick={() => handleRate(4)}>
                    <strong>Baik</strong>
                    <span>{Math.max(2, Math.round((currentCard.intervalDays || 1) * 2.2))} hari</span>
                  </button>
                  <button type="button" className="fc-rate-btn easy" onClick={() => handleRate(5)}>
                    <strong>Mudah</strong>
                    <span>{Math.max(4, Math.round((currentCard.intervalDays || 1) * 3.2))} hari</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="fc-empty">
              <CheckCircle2 size={34} />
              <h3>{cards.length > 0 ? 'Semua ulasan hari ini selesai!' : 'Belum ada Flashcard'}</h3>
              <p>
                {cards.length > 0
                  ? 'Kartu akan muncul otomatis tepat sebelum kamu lupa berdasarkan jadwal Spaced Repetition.'
                  : 'Klik ikon Flashcard di bawah jawaban AI mana saja untuk membuat kartu belajar otomatis, atau tambahkan manual di tab Kelola.'}
              </p>
              <button type="button" className="btn-white-outline" onClick={() => setMode('manage')}>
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
                placeholder="Pertanyaan / Konsep depan kartu…"
                value={frontDraft}
                onChange={(e) => setFrontDraft(e.target.value)}
              />
              <textarea
                className="fc-textarea"
                rows={2}
                placeholder="Jawaban singkat di belakang kartu…"
                value={backDraft}
                onChange={(e) => setBackDraft(e.target.value)}
              />
              <button type="submit" className="fc-submit-btn">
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
                      <div className="fc-list-q">{c.front}</div>
                      <div className="fc-list-a">{c.back}</div>
                    </div>
                    <button
                      type="button"
                      className="icon-btn-ghost"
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
    </div>
  );
}
