import React, { useState } from 'react';
import { X, Sparkles, Plus, Trash2, Check, Loader2, Wand2 } from 'lucide-react';
import { autoCreateSkillFromPrompt } from './agentEngine.js';

export default function SkillsModal({
  open,
  onClose,
  skills = [],
  onToggleSkill,
  onAddSkill,
  onDeleteSkill,
  callAI,
  showToast,
}) {
  const [autoPrompt, setAutoPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [instruction, setInstruction] = useState('');

  if (!open) return null;

  async function handleAutoCreate(e) {
    e.preventDefault();
    if (!autoPrompt.trim() || busy) return;
    setBusy(true);
    try {
      const skill = await autoCreateSkillFromPrompt(autoPrompt.trim(), callAI);
      onAddSkill?.(skill);
      setAutoPrompt('');
      showToast?.(`Skill "${skill.name}" dibuat & langsung aktif`);
    } finally {
      setBusy(false);
    }
  }

  function handleManualAdd(e) {
    e.preventDefault();
    if (!name.trim() || !instruction.trim()) return;
    const skill = {
      id: `skill_${Date.now()}`,
      name: name.trim().slice(0, 48),
      description: (description.trim() || instruction.trim()).slice(0, 140),
      instruction: instruction.trim().slice(0, 600),
      enabled: true,
      builtIn: false,
      createdAt: Date.now(),
    };
    onAddSkill?.(skill);
    setName('');
    setDescription('');
    setInstruction('');
    setManualOpen(false);
    showToast?.(`Skill "${skill.name}" ditambahkan`);
  }

  const activeCount = skills.filter((s) => s.enabled).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="skills-modal-card anim-panel-playful" onClick={(e) => e.stopPropagation()}>
        <div className="skills-modal-head">
          <div>
            <h2 className="skills-modal-title">NORTH Agent Skills</h2>
            <p className="skills-modal-sub">
              {activeCount} skill aktif — otomatis memandu cara NORTH berpikir, mencari, dan mengajar.
            </p>
          </div>
          <button type="button" className="focus-close-btn" onClick={onClose} aria-label="Tutup">
            <X size={16} />
          </button>
        </div>

        {/* 1-Click Auto-Create Skill */}
        <form className="skills-auto-form" onSubmit={handleAutoCreate}>
          <div className="skills-auto-label">
            <Wand2 size={14} />
            <span>Buat Skill Otomatis dengan AI</span>
          </div>
          <div className="skills-auto-row">
            <input
              type="text"
              className="skills-auto-input"
              value={autoPrompt}
              onChange={(e) => setAutoPrompt(e.target.value)}
              placeholder="Contoh: Mentor persiapan olimpiade psikologi & evaluasi esai..."
              disabled={busy}
            />
            <button type="submit" className="skills-auto-btn" disabled={!autoPrompt.trim() || busy}>
              {busy ? <Loader2 size={14} className="spin-ico" /> : <Sparkles size={14} />}
              <span>{busy ? 'Membuat…' : 'Buat Otomatis'}</span>
            </button>
          </div>
        </form>

        <div className="skills-list-scroll">
          {skills.map((skill) => (
            <div key={skill.id} className={`skill-item-row ${skill.enabled ? 'is-active' : ''}`}>
              <div className="skill-item-main">
                <div className="skill-item-top">
                  <span className="skill-item-name">{skill.name}</span>
                  {skill.builtIn && <span className="skill-badge-builtin">Bawaan</span>}
                </div>
                <p className="skill-item-desc">{skill.description}</p>
              </div>
              <div className="skill-item-actions">
                <button
                  type="button"
                  className={`skill-toggle-btn ${skill.enabled ? 'on' : ''}`}
                  onClick={() => onToggleSkill?.(skill.id)}
                  title={skill.enabled ? 'Nonaktifkan skill' : 'Aktifkan skill'}
                >
                  {skill.enabled ? <Check size={13} /> : null}
                  <span>{skill.enabled ? 'Aktif' : 'Nonaktif'}</span>
                </button>
                {!skill.builtIn && (
                  <button
                    type="button"
                    className="skill-del-btn"
                    onClick={() => onDeleteSkill?.(skill.id)}
                    title="Hapus skill"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="skills-modal-foot">
          <button
            type="button"
            className="skills-manual-trigger"
            onClick={() => setManualOpen((v) => !v)}
          >
            <Plus size={14} />
            <span>{manualOpen ? 'Tutup form manual' : 'Tambah skill manual'}</span>
          </button>
        </div>

        {manualOpen && (
          <form className="skills-manual-form" onSubmit={handleManualAdd}>
            <input
              type="text"
              className="skills-auto-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama skill (misal: Tutor IELTS Writing)"
              required
            />
            <input
              type="text"
              className="skills-auto-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deskripsi singkat (opsional)"
            />
            <textarea
              className="skills-manual-textarea"
              rows={3}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Instruksi cara AI bekerja saat skill ini aktif..."
              required
            />
            <button type="submit" className="skills-auto-btn" style={{ alignSelf: 'flex-end' }}>
              <span>Simpan Skill</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
