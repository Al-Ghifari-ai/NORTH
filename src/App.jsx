import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  User,
  TrendingUp,
  Bookmark,
  Cpu,
  Database,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  FileEdit,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Check,
  Calendar,
  Palette,
  Keyboard,
  Info,
  Lock,
  Copy,
  Trash2,
  MessageSquare,
} from 'lucide-react';
import { loadState, saveState, resetState } from './storage.js';
import { PROVIDERS, getProvider, callAI } from './providers.js';
import {
  buildTutorSystemPrompt,
  buildQuizSystemPrompt,
  extractNextStep,
} from './prompts.js';
import MarkdownView from './markdown.jsx';
import MountainProgress from './MountainProgress.jsx';
import QuizCard from './QuizCard.jsx';

const PROVIDER_ROWS = [
  ['openai', 'claude', 'gemini'],
  ['deepseek', 'openrouter', 'codex'],
  ['mistral', 'nvidia', 'kimi'],
  ['glm', 'ollama', 'lmstudio'],
  ['custom'],
];

const DEFAULT_TOPICS = [
  'Artificial Intelligence',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Science',
  'Technology',
  'Languages',
  'Psychology',
  'Economics',
  'History',
  'Design',
  'Writing',
  'Programming',
];

const ONBOARDING_STEPS = [
  {
    key: 'topics',
    title: 'Topik apa yang ingin kamu pelajari?',
    subtitle: 'Boleh pilih beberapa — atau tambahkan topikmu sendiri.',
    multi: true,
    allowCustom: true,
    options: DEFAULT_TOPICS,
  },
  {
    key: 'level',
    title: 'Seberapa familiar kamu dengan topik utamamu?',
    subtitle: 'NORTH akan menyesuaikan kedalaman penjelasan dari titik ini.',
    options: ['Baru mulai dari nol', 'Pemula', 'Menengah', 'Sudah mahir, ingin pendalaman'],
  },
  {
    key: 'goal',
    title: 'Apa tujuan utama belajarmu sekarang?',
    subtitle: 'Pilih yang paling dekat dengan targetmu saat ini.',
    options: [
      'Memahami konsep dari nol sampai bisa praktik',
      'Persiapan ujian atau tugas sekolah/kuliah',
      'Meningkatkan skill untuk proyek nyata',
      'Eksplorasi santai setiap hari',
    ],
  },
  {
    key: 'style',
    title: 'Gaya penjelasan seperti apa yang paling cocok?',
    subtitle: 'Kamu selalu bisa menggantinya kapan saja dari bilah atas.',
    options: [
      'Langsung ke inti + analogi sederhana',
      'Bertahap langkah demi langkah',
      'Banyak latihan soal & kuis singkat',
      'Diskusi interaktif (Sokratik)',
    ],
  },
  {
    key: 'pace',
    title: 'Ritme belajar yang kamu sukai?',
    subtitle: 'Biar tidak terasa terburu-buru atau terlalu lambat.',
    options: ['Santai & mendalam', 'Bertahap', 'Cepat & padat'],
  },
  {
    key: 'examples',
    title: 'Contoh seperti apa yang paling cepat kamu tangkap?',
    subtitle: 'Membantu NORTH memilih ilustrasi yang relevan.',
    options: [
      'Kehidupan sehari-hari & kasus nyata',
      'Kode program & teknis',
      'Perbandingan & tabel ringkas',
      'Studi kasus singkat',
    ],
  },
  {
    key: 'language',
    title: 'Bahasa utama tutor?',
    subtitle: 'Bisa dicampur istilah teknis Inggris jika diperlukan.',
    options: ['Bahasa Indonesia', 'English', 'Indonesia + istilah teknis Inggris'],
  },
  {
    key: 'dailyMinutes',
    title: 'Berapa lama target belajarmu per hari?',
    subtitle: 'Konsisten sedikit demi sedikit jauh lebih efektif.',
    options: ['15 menit', '30 menit', '45 menit', '60 menit+'],
  },
  {
    key: 'schedule',
    title: 'Kapan biasanya kamu paling fokus belajar?',
    subtitle: 'Untuk membantu mengatur ritme sesimu.',
    options: ['Pagi hari', 'Siang hari', 'Sore hari', 'Malam hari'],
  },
  {
    key: 'challenge',
    title: 'Tantangan terbesar saat belajar mandiri?',
    subtitle: 'NORTH akan aktif membantu di bagian ini.',
    options: [
      'Istilah teknis yang membingungkan',
      'Sulit menjaga konsistensi',
      'Bingung mulai dari mana',
      'Cepat lupa kalau tidak langsung latihan',
    ],
  },
  {
    key: 'quizStyle',
    title: 'Format kuis favoritmu setelah belajar?',
    subtitle: 'Siap dipakai setiap kali kamu klik Buat Kuis.',
    options: [
      'Pilihan ganda + penjelasan singkat',
      'Campuran teori & studi kasus',
      'Soal cepat 3 nomor',
    ],
  },
];

const TUTOR_MODES = ['Bebas', 'Sokratik', 'Langkah demi Langkah', 'Ringkas', 'Analogi'];

const FALLBACK_QUIZZES = {
  Fotosintesis: {
    title: 'Kuis Fotosintesis',
    topic: 'Fotosintesis',
    questions: [
      {
        question: 'Di mana reaksi terang pada fotosintesis berlangsung?',
        options: ['Stroma', 'Membran tilakoid', 'Nukleus', 'Dinding sel'],
        correctIndex: 1,
        explanation: 'Pigmen klorofil dan pembawa elektron tertanam di dalam membran tilakoid.',
      },
      {
        question: 'Gas apa yang dilepaskan sebagai hasil sampingan dari fotolisis air?',
        options: ['Karbon dioksida', 'Nitrogen', 'Oksigen', 'Metana'],
        correctIndex: 2,
        explanation: 'Pemecahan molekul air (H₂O) oleh energi cahaya melepaskan oksigen (O₂).',
      },
      {
        question: 'Siklus Calvin terjadi di bagian kloroplas yang disebut...',
        options: ['Stroma', 'Tilakoid', 'Vakuola', 'Mitokondria'],
        correctIndex: 0,
        explanation: 'Reaksi gelap (Siklus Calvin) memanfaatkan ATP dan NADPH di dalam stroma untuk membentuk glukosa.',
      },
    ],
  },
  default: {
    title: 'Kuis Artificial Intelligence',
    topic: 'Artificial Intelligence',
    questions: [
      {
        question: 'Jenis pembelajaran mesin yang melatih model menggunakan data berlabel disebut...',
        options: [
          'Unsupervised learning',
          'Supervised learning',
          'Reinforcement learning',
          'Zero-shot inference',
        ],
        correctIndex: 1,
        explanation: 'Supervised learning memetakan input ke output menggunakan pasangan data dan label yang sudah diketahui.',
      },
      {
        question: 'Tahap saat model yang sudah dilatih digunakan untuk memprediksi data baru disebut...',
        options: ['Tokenization', 'Overfitting', 'Inference', 'Backpropagation'],
        correctIndex: 2,
        explanation: 'Inference adalah proses menjalankan model terlatih pada data baru untuk menghasilkan prediksi.',
      },
      {
        question: 'Metrik mana yang lebih diprioritaskan jika salah mendeteksi email penting sebagai spam sangat merugikan?',
        options: ['Precision', 'Recall', 'Loss function', 'Epoch'],
        correctIndex: 0,
        explanation: 'Precision tinggi memastikan prediksi positif (spam) benar-benar akurat sehingga false positive minimal.',
      },
    ],
  },
};

function formatMinutes(totalMin) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m} mnt`;
  return `${h} jam ${m} mnt`;
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [onbStep, setOnbStep] = useState(0);
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [composerText, setComposerText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const [progressRange, setProgressRange] = useState('7 Hari Terakhir');
  const [selectedTopicName, setSelectedTopicName] = useState(
    () => loadState().progress.topics[0]?.name || 'Artificial Intelligence'
  );
  const [settingsTab, setSettingsTab] = useState('umum');
  const [savedToast, setSavedToast] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.activeConversationId, state.conversations, isSending]);

  const activeProvider = getProvider(state.providerId);
  const activeApiKey = state.apiKeys[state.providerId] || '';
  const activeConv =
    state.conversations.find((c) => c.id === state.activeConversationId) ||
    state.conversations[0];

  const selectedTopicObj =
    state.progress.topics.find((t) => t.name === selectedTopicName) ||
    state.progress.topics[0];

  function updateState(patch) {
    setState((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }));
  }

  function showToast(msg) {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 2200);
  }

  function handleNewChat(initialTopic = null) {
    const id = `conv-${Date.now()}`;
    const newConv = {
      id,
      title: initialTopic ? `Belajar ${initialTopic}` : 'Percakapan baru',
      topic: initialTopic || state.profile.topics[0] || 'Umum',
      updatedAt: Date.now(),
      messages: [],
    };
    updateState((prev) => ({
      ...prev,
      screen: 'app',
      activeTab: 'chat',
      conversations: [newConv, ...prev.conversations],
      activeConversationId: id,
    }));
    setChatError('');
  }

  function handleDeleteConv(e, id) {
    e.stopPropagation();
    updateState((prev) => {
      const remaining = prev.conversations.filter((c) => c.id !== id);
      if (!remaining.length) {
        const fresh = {
          id: `conv-${Date.now()}`,
          title: 'Percakapan baru',
          topic: prev.profile.topics[0] || 'Umum',
          updatedAt: Date.now(),
          messages: [],
        };
        return { ...prev, conversations: [fresh], activeConversationId: fresh.id };
      }
      return {
        ...prev,
        conversations: remaining,
        activeConversationId:
          prev.activeConversationId === id ? remaining[0].id : prev.activeConversationId,
      };
    });
  }

  async function handleStartQuiz(explicitTopic = null) {
    const topic =
      explicitTopic ||
      activeConv?.topic ||
      state.profile.topics[0] ||
      'Fotosintesis';

    const quizConvId = `quiz-${Date.now()}`;
    const userPrompt = `Buatkan kuis tentang ${topic.toLowerCase()}.`;

    // Show immediate conversation entry
    const pendingConv = {
      id: quizConvId,
      title: `Kuis ${topic}`,
      topic,
      isQuiz: true,
      updatedAt: Date.now(),
      messages: [
        { id: `u-${Date.now()}`, role: 'user', content: userPrompt, timestamp: Date.now() },
      ],
      quiz: null,
    };

    updateState((prev) => ({
      ...prev,
      screen: 'app',
      activeTab: 'chat',
      conversations: [pendingConv, ...prev.conversations],
      activeConversationId: quizConvId,
    }));

    setIsSending(true);
    setChatError('');

    let quizData = null;
    if (activeApiKey || !activeProvider.needsKey) {
      try {
        const raw = await callAI({
          providerId: state.providerId,
          apiKey: activeApiKey,
          customConfig: state.customConfig,
          systemPrompt: buildQuizSystemPrompt(topic, 3),
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.4,
        });
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
            quizData = parsed;
          }
        }
      } catch {
        // Fallback to clean built-in quiz below
      }
    }

    if (!quizData) {
      quizData = topic.toLowerCase().includes('foto')
        ? FALLBACK_QUIZZES.Fotosintesis
        : {
            ...FALLBACK_QUIZZES.default,
            title: `Kuis ${topic}`,
            topic,
          };
    }

    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === quizConvId ? { ...c, quiz: quizData } : c
      ),
    }));
    setIsSending(false);
  }

  async function handleSendMessage(e) {
    e?.preventDefault();
    const text = composerText.trim();
    if (!text || isSending) return;

    // Detect direct quiz request from composer
    if (/^buat(?:kan)?\s+kuis\b/i.test(text)) {
      const m = text.match(/tentang\s+(.+?)[.?!]?$/i);
      setComposerText('');
      await handleStartQuiz(m ? m[1].trim() : activeConv?.topic || 'Fotosintesis');
      return;
    }

    setComposerText('');
    setChatError('');

    const convId = activeConv.id;
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };

    const nextHistory = [...(activeConv.messages || []), userMsg];
    const nextTitle =
      activeConv.messages.length === 0
        ? text.length > 42
          ? `${text.slice(0, 42)}…`
          : text
        : activeConv.title;

    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? { ...c, title: nextTitle, isQuiz: false, quiz: null, messages: nextHistory, updatedAt: Date.now() }
          : c
      ),
    }));

    setIsSending(true);
    try {
      const rawReply = await callAI({
        providerId: state.providerId,
        apiKey: activeApiKey,
        customConfig: state.customConfig,
        systemPrompt: buildTutorSystemPrompt(state.profile, state.tutorMode),
        messages: nextHistory.slice(-12),
      });

      const { body, nextStep } = extractNextStep(rawReply);
      const aiMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: body || rawReply,
        nextStep,
        modelLabel: state.tutorMode.toLowerCase(),
        timestamp: Date.now(),
      };

      updateState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === convId
            ? { ...c, messages: [...nextHistory, aiMsg], updatedAt: Date.now() }
            : c
        ),
        progress: {
          ...prev.progress,
          studyMinutes: prev.progress.studyMinutes + 5,
        },
      }));
    } catch (err) {
      setChatError(err?.message || 'Gagal menghubungi penyedia AI.');
    } finally {
      setIsSending(false);
    }
  }

  function handleQuizComplete({ topic, correct, total }) {
    updateState((prev) => {
      const nextCorrect = prev.progress.quizCorrect + correct;
      const nextTotal = prev.progress.quizTotal + total;
      const topics = prev.progress.topics.map((t) => {
        if (t.name.toLowerCase() === (topic || '').toLowerCase()) {
          const bump = Math.min(100, t.percent + Math.round((correct / total) * 8));
          return {
            ...t,
            percent: bump,
            minutes: t.minutes + 10,
            quizAccuracy: Math.round(((t.quizAccuracy + (correct / total) * 100) / 2)),
          };
        }
        return t;
      });
      return {
        ...prev,
        progress: {
          ...prev.progress,
          studyMinutes: prev.progress.studyMinutes + 10,
          quizCorrect: nextCorrect,
          quizTotal: nextTotal,
          topics,
        },
      };
    });
  }

  function handleSaveMaterial(msg) {
    updateState((prev) => {
      if (prev.savedMaterials.some((s) => s.id === msg.id)) return prev;
      return {
        ...prev,
        savedMaterials: [
          {
            id: msg.id,
            title: activeConv?.title || 'Catatan Tutor',
            content: msg.content,
            savedAt: Date.now(),
          },
          ...prev.savedMaterials,
        ],
      };
    });
    showToast('Disimpan ke Saved Materials');
  }

  function handleCopyMessage(msg) {
    navigator.clipboard?.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  function handleExportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'north-data-lokal.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  /* ========================================================================
     SCREEN 1: WELCOME (bagian awal.jpeg)
     ======================================================================== */
  if (state.screen === 'welcome') {
    return (
      <div className="bg-welcome-screen">
        <div className="welcome-cta-stack">
          <p className="welcome-tagline">Belajar lebih tenang, terarah, dan sesuai ritmemu.</p>
          <button
            type="button"
            className="welcome-start-btn"
            onClick={() => updateState({ screen: 'provider' })}
          >
            Mulai
          </button>
        </div>
      </div>
    );
  }

  /* ========================================================================
     SCREEN 2: PENYEDIA AI (pemilihan ai.jpeg)
     ======================================================================== */
  if (state.screen === 'provider') {
    const showEndpointFields =
      state.providerId === 'custom' ||
      state.providerId === 'ollama' ||
      state.providerId === 'lmstudio';

    return (
      <div className="bg-setup-screen">
        <div className="provider-card">
          <h1 className="provider-title">Penyedia AI</h1>
          <p className="provider-subtitle">
            Pilih penyedia dan tempel API key — tersimpan lokal di perangkatmu.
          </p>

          <div className="provider-pills-grid">
            {PROVIDER_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="provider-pill-row">
                {row.map((pid) => {
                  const p = getProvider(pid);
                  const active = state.providerId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      className={`provider-pill ${active ? 'active' : ''}`}
                      onClick={() => updateState({ providerId: pid })}
                    >
                      {active && <Check size={14} strokeWidth={2.6} />}
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="provider-divider" />

          <div className="provider-input-stack">
            <input
              type="password"
              className="provider-pill-input"
              placeholder={activeProvider.placeholder}
              value={activeApiKey}
              onChange={(e) =>
                updateState((prev) => ({
                  ...prev,
                  apiKeys: { ...prev.apiKeys, [prev.providerId]: e.target.value },
                }))
              }
            />
            {showEndpointFields && (
              <>
                <input
                  type="text"
                  className="provider-pill-input"
                  placeholder={`Base URL (${activeProvider.baseUrl})`}
                  value={state.customConfig.baseUrl}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      customConfig: { ...prev.customConfig, baseUrl: e.target.value },
                    }))
                  }
                />
                <input
                  type="text"
                  className="provider-pill-input"
                  placeholder={`Nama model (${activeProvider.defaultModel})`}
                  value={state.customConfig.model}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      customConfig: { ...prev.customConfig, model: e.target.value },
                    }))
                  }
                />
              </>
            )}
          </div>

          <button
            type="button"
            className="provider-continue-btn"
            onClick={() => updateState({ screen: 'onboarding' })}
          >
            Lanjut
          </button>

          <button
            type="button"
            className="provider-skip-btn"
            onClick={() => updateState({ screen: 'app', activeTab: 'chat' })}
          >
            Lewati
          </button>
        </div>
      </div>
    );
  }

  /* ========================================================================
     SCREEN 3: ONBOARDING (kuis.jpeg)
     ======================================================================== */
  if (state.screen === 'onboarding') {
    const step = ONBOARDING_STEPS[onbStep];
    const pct = Math.round(((onbStep + 1) / ONBOARDING_STEPS.length) * 100);
    const currentVal = state.profile[step.key];

    function toggleOption(opt) {
      if (step.multi) {
        const list = Array.isArray(currentVal) ? currentVal : [];
        const next = list.includes(opt) ? list.filter((x) => x !== opt) : [...list, opt];
        updateState((prev) => ({ ...prev, profile: { ...prev.profile, [step.key]: next } }));
      } else {
        updateState((prev) => ({ ...prev, profile: { ...prev.profile, [step.key]: opt } }));
      }
    }

    function addCustomTopic() {
      const clean = customTopicInput.trim();
      if (!clean) return;
      const list = Array.isArray(state.profile.topics) ? state.profile.topics : [];
      if (!list.includes(clean)) {
        updateState((prev) => ({
          ...prev,
          profile: { ...prev.profile, topics: [...list, clean] },
        }));
      }
      setCustomTopicInput('');
    }

    const displayOptions = step.multi
      ? Array.from(new Set([...step.options, ...(Array.isArray(currentVal) ? currentVal : [])]))
      : step.options;

    return (
      <div className="bg-setup-screen">
        <div className="onboarding-card">
          <div className="onb-meta-row">
            <span>
              Onboarding · {onbStep + 1} dari {ONBOARDING_STEPS.length}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="onb-progress-track">
            <div className="onb-progress-fill" style={{ width: `${pct}%` }} />
          </div>

          <h1 className="onb-title">{step.title}</h1>
          <p className="onb-subtitle">{step.subtitle}</p>

          <div className="onb-chips">
            {displayOptions.map((opt) => {
              const active = step.multi
                ? Array.isArray(currentVal) && currentVal.includes(opt)
                : currentVal === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`onb-chip ${active ? 'active' : ''}`}
                  onClick={() => toggleOption(opt)}
                >
                  {active && <Check size={14} strokeWidth={2.5} />}
                  <span>{opt}</span>
                </button>
              );
            })}
            {step.allowCustom && (
              <button
                type="button"
                className="onb-chip dashed"
                onClick={() => document.getElementById('onb-custom-field')?.focus()}
              >
                <Plus size={14} />
                <span>Custom</span>
              </button>
            )}
          </div>

          {step.allowCustom && (
            <div className="onb-custom-row">
              <input
                id="onb-custom-field"
                type="text"
                className="onb-custom-input"
                placeholder="Tulis topik custom (mis. Akuntansi, Musik)..."
                value={customTopicInput}
                onChange={(e) => setCustomTopicInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustomTopic()}
              />
              <button type="button" className="btn-white-outline" onClick={addCustomTopic}>
                Tambah
              </button>
            </div>
          )}

          <div className="onb-footer">
            <button
              type="button"
              className="btn-white-outline"
              onClick={() => {
                if (onbStep === 0) updateState({ screen: 'provider' });
                else setOnbStep((s) => s - 1);
              }}
            >
              Kembali
            </button>
            <button
              type="button"
              className="btn-dark-solid"
              onClick={() => {
                if (onbStep + 1 < ONBOARDING_STEPS.length) setOnbStep((s) => s + 1);
                else updateState({ screen: 'app', activeTab: 'chat' });
              }}
            >
              {onbStep + 1 < ONBOARDING_STEPS.length ? 'Lanjut' : 'Mulai Belajar'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ========================================================================
     SCREEN 4: PENGATURAN (bagian pengaturan.jpeg)
     ======================================================================== */
  if (state.screen === 'settings') {
    const s = state.settings;
    const setSetting = (key, val) =>
      updateState((prev) => ({ ...prev, settings: { ...prev.settings, [key]: val } }));

    return (
      <div className="bg-settings-screen">
        <button
          type="button"
          className="settings-back-btn"
          onClick={() => updateState({ screen: 'app' })}
        >
          <ArrowLeft size={15} />
          <span>Kembali ke Chat</span>
        </button>

        <div className="settings-modal">
          <div className="settings-left">
            <h2 className="settings-left-title">Pengaturan</h2>
            {[
              { id: 'umum', label: 'Umum', icon: Settings },
              { id: 'provider', label: 'Penyedia AI', icon: Cpu },
              { id: 'tampilan', label: 'Tampilan', icon: Palette },
              { id: 'data', label: 'Data Lokal', icon: Database },
              { id: 'pintasan', label: 'Pintasan', icon: Keyboard },
              { id: 'tentang', label: 'Tentang NORTH', icon: Info },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`settings-nav-btn ${settingsTab === item.id ? 'active' : ''}`}
                  onClick={() => setSettingsTab(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="settings-right">
            {settingsTab === 'umum' && (
              <>
                <h3 className="settings-panel-title">Umum</h3>
                <p className="settings-panel-sub">Atur bahasa, tampilan, dan perilaku aplikasi.</p>

                <div className="settings-row">
                  <span>Bahasa antarmuka</span>
                  <select
                    className="topic-select"
                    value={s.language}
                    onChange={(e) => setSetting('language', e.target.value)}
                  >
                    <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                    <option value="English">English</option>
                  </select>
                </div>

                <div className="settings-row">
                  <span>Tema tampilan</span>
                  <div className="segmented-ctrl">
                    {['Terang', 'Gelap', 'Sistem'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`seg-btn ${s.theme === t ? 'active' : ''}`}
                        onClick={() => setSetting('theme', t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-row">
                  <span>Latar belakang</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="settings-pill-badge">{s.background}</span>
                    <button
                      type="button"
                      className="pill-btn-sm"
                      onClick={() => setSettingsTab('tampilan')}
                    >
                      Ubah
                    </button>
                  </div>
                </div>

                <div className="settings-row">
                  <span>Lanjutkan percakapan terakhir saat dibuka</span>
                  <button
                    type="button"
                    className={`toggle-switch ${s.resumeLastChat ? 'on' : ''}`}
                    onClick={() => setSetting('resumeLastChat', !s.resumeLastChat)}
                    aria-label="Lanjutkan percakapan terakhir"
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <span>Simpan otomatis riwayat chat lokal</span>
                  <button
                    type="button"
                    className={`toggle-switch ${s.autoSaveLocal ? 'on' : ''}`}
                    onClick={() => setSetting('autoSaveLocal', !s.autoSaveLocal)}
                    aria-label="Simpan otomatis riwayat chat"
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <span>Efek suara halus saat kuis selesai</span>
                  <button
                    type="button"
                    className={`toggle-switch ${s.quizSound ? 'on' : ''}`}
                    onClick={() => setSetting('quizSound', !s.quizSound)}
                    aria-label="Efek suara kuis"
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>
              </>
            )}

            {settingsTab === 'provider' && (
              <>
                <h3 className="settings-panel-title">Penyedia AI</h3>
                <p className="settings-panel-sub">
                  Penyedia aktif: <strong>{activeProvider.name}</strong> ({activeProvider.defaultModel})
                </p>
                <div className="settings-row">
                  <span>Ganti penyedia atau API key</span>
                  <button
                    type="button"
                    className="btn-dark-solid"
                    onClick={() => updateState({ screen: 'provider' })}
                  >
                    Buka Pengaturan Penyedia
                  </button>
                </div>
              </>
            )}

            {settingsTab === 'tampilan' && (
              <>
                <h3 className="settings-panel-title">Tampilan</h3>
                <p className="settings-panel-sub">
                  Latar belakang HD 2720×1530 tanpa kompresi berlebih.
                </p>
                <div className="settings-row">
                  <span>Tema latar</span>
                  <span className="settings-pill-badge">Langit & Awan (Bawaan)</span>
                </div>
              </>
            )}

            {settingsTab === 'data' && (
              <>
                <h3 className="settings-panel-title">Data Lokal</h3>
                <p className="settings-panel-sub">
                  Seluruh percakapan, progres, dan API key disimpan lokal di perangkatmu.
                </p>
                <div className="settings-row">
                  <span>Ekspor cadangan JSON</span>
                  <button type="button" className="btn-white-outline" onClick={handleExportData}>
                    Unduh JSON
                  </button>
                </div>
                <div className="settings-row">
                  <span>Reset seluruh data lokal</span>
                  <button
                    type="button"
                    className="btn-white-outline"
                    style={{ color: '#b91c1c', borderColor: 'rgba(185,28,28,0.3)' }}
                    onClick={() => {
                      setState(resetState());
                      showToast('Data lokal direset');
                    }}
                  >
                    Reset Data
                  </button>
                </div>
              </>
            )}

            {settingsTab === 'pintasan' && (
              <>
                <h3 className="settings-panel-title">Pintasan</h3>
                <p className="settings-panel-sub">Navigasi cepat saat belajar.</p>
                <div className="settings-row">
                  <span>Kirim pesan</span>
                  <span className="settings-pill-badge">Enter</span>
                </div>
                <div className="settings-row">
                  <span>Buat kuis cepat</span>
                  <span className="settings-pill-badge">Ketik “Buatkan kuis tentang …”</span>
                </div>
              </>
            )}

            {settingsTab === 'tentang' && (
              <>
                <h3 className="settings-panel-title">Tentang NORTH</h3>
                <p className="settings-panel-sub">
                  Tutor belajar pribadi untuk Windows & macOS Apple Silicon (M-Series).
                </p>
                <div className="settings-row">
                  <span>Versi aplikasi</span>
                  <span className="settings-pill-badge">v0.6.2.3</span>
                </div>
                <div className="settings-row">
                  <span>Penyimpanan</span>
                  <span className="settings-pill-badge">100% Lokal (Tanpa Server)</span>
                </div>
              </>
            )}

            <div className="settings-footer">
              <span className="settings-lock-note">
                <Lock size={14} />
                <span>{savedToast || 'Data tersimpan lokal di perangkat'}</span>
              </span>
              <button
                type="button"
                className="btn-dark-solid"
                style={{ borderRadius: 999, padding: '0 22px' }}
                onClick={() => showToast('Pengaturan tersimpan')}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ========================================================================
     SCREEN 5: MAIN APP (CHAT, QUIZ, PROGRES, PROFIL, SAVED)
     ======================================================================== */
  const collapsed = state.sidebarCollapsed;
  const quizAccuracyPct = state.progress.quizTotal
    ? Math.round((state.progress.quizCorrect / state.progress.quizTotal) * 100)
    : 78;

  const topbarTitle =
    state.activeTab === 'progress'
      ? 'NORTH — Progres Belajar'
      : state.activeTab === 'profile'
        ? 'NORTH — Profil Belajar'
        : state.activeTab === 'saved'
          ? 'NORTH — Saved Materials'
          : activeConv?.isQuiz
            ? `NORTH — ${activeConv.title}`
            : 'NORTH — Tutor Belajar Pribadi';

  return (
    <div className="app-shell">
      {/* LEFT SIDEBAR (Wide & Collapsed matching both reference screenshots) */}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-brand-row">
          <div className="brand-left">
            <img src="/logo.png" alt="NORTH" className="brand-logo" />
            {!collapsed && <span className="brand-name">NORTH</span>}
          </div>
          <button
            type="button"
            className="icon-btn-ghost"
            title={collapsed ? 'Lebarkan sidebar' : 'Sempitkan sidebar'}
            onClick={() => updateState({ sidebarCollapsed: !collapsed })}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        {collapsed ? (
          <button
            type="button"
            className="new-chat-circle"
            title="Chat baru"
            onClick={() => handleNewChat()}
          >
            <Plus size={17} />
          </button>
        ) : (
          <button
            type="button"
            className="new-chat-btn"
            onClick={() => handleNewChat()}
          >
            <Plus size={16} />
            <span>Chat baru</span>
          </button>
        )}

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`sidebar-nav-item ${state.activeTab === 'profile' ? 'active' : ''}`}
            title="Profil belajar"
            onClick={() => updateState({ activeTab: 'profile' })}
          >
            <User size={17} />
            {!collapsed && <span>Profil belajar</span>}
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${state.activeTab === 'progress' ? 'active' : ''}`}
            title="Progres"
            onClick={() => updateState({ activeTab: 'progress' })}
          >
            <TrendingUp size={17} />
            {!collapsed && <span>Progres</span>}
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${state.activeTab === 'saved' ? 'active' : ''}`}
            title="Saved Materials"
            onClick={() => updateState({ activeTab: 'saved' })}
          >
            <Bookmark size={17} />
            {!collapsed && <span>Saved Materials</span>}
          </button>

          {collapsed && (
            <button
              type="button"
              className={`sidebar-nav-item ${state.activeTab === 'chat' ? 'active' : ''}`}
              title="Percakapan"
              style={{ marginTop: 10 }}
              onClick={() => updateState({ activeTab: 'chat' })}
            >
              <MessageSquare size={17} />
            </button>
          )}
        </nav>

        {!collapsed && (
          <>
            <div className="sidebar-sep" />
            <div className="sidebar-section-head">
              <span className="sidebar-section-label">PERCAKAPAN</span>
              <span className="sidebar-count-badge">{state.conversations.length}</span>
            </div>
            <div className="conv-list">
              {state.conversations.map((conv) => {
                const isAct = state.activeTab === 'chat' && conv.id === activeConv?.id;
                return (
                  <div
                    key={conv.id}
                    role="button"
                    tabIndex={0}
                    className={`conv-item ${isAct ? 'active' : ''}`}
                    onClick={() =>
                      updateState({ activeTab: 'chat', activeConversationId: conv.id })
                    }
                    onKeyDown={(e) =>
                      e.key === 'Enter' &&
                      updateState({ activeTab: 'chat', activeConversationId: conv.id })
                    }
                  >
                    <span className="conv-title">{conv.title}</span>
                    <button
                      type="button"
                      className="conv-del-btn"
                      title="Hapus percakapan"
                      onClick={(e) => handleDeleteConv(e, conv.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="sidebar-bottom">
          <button
            type="button"
            className="sidebar-nav-item"
            title="Penyedia AI"
            onClick={() => updateState({ screen: 'provider' })}
          >
            <Cpu size={17} />
            {!collapsed && <span>Penyedia AI</span>}
          </button>
          <button
            type="button"
            className="sidebar-nav-item"
            title="Data lokal"
            onClick={() => {
              setSettingsTab('data');
              updateState({ screen: 'settings' });
            }}
          >
            <Database size={17} />
            {!collapsed && <span>Data lokal</span>}
          </button>

          <div className="sidebar-account">
            <div className="account-info">
              <span className="account-avatar">
                <User size={15} />
              </span>
              {!collapsed && (
                <div>
                  <div className="account-name">Akun Saya</div>
                  <div className="account-sub">Mode Lokal</div>
                </div>
              )}
            </div>
            <button
              type="button"
              className="icon-btn-ghost"
              title="Pengaturan"
              onClick={() => {
                setSettingsTab('umum');
                updateState({ screen: 'settings' });
              }}
            >
              <Settings size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT CANVAS */}
      <main className="main-canvas">
        <header className="topbar">
          <h1 className="topbar-title">{topbarTitle}</h1>

          <div className="topbar-actions">
            {state.activeTab === 'progress' ? (
              <div className="dropdown-wrap">
                <button
                  type="button"
                  className="pill-frosted-btn"
                  onClick={() => setRangeMenuOpen((o) => !o)}
                >
                  <Calendar size={14} />
                  <span>{progressRange}</span>
                  <ChevronDown size={14} />
                </button>
                {rangeMenuOpen && (
                  <div className="dropdown-menu">
                    {['7 Hari Terakhir', '30 Hari Terakhir', 'Semua Waktu'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`dropdown-item ${progressRange === r ? 'active' : ''}`}
                        onClick={() => {
                          setProgressRange(r);
                          setRangeMenuOpen(false);
                        }}
                      >
                        <span>{r}</span>
                        {progressRange === r && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="dropdown-wrap">
                <button
                  type="button"
                  className="pill-frosted-btn"
                  onClick={() => setModeMenuOpen((o) => !o)}
                >
                  <Sparkles size={14} />
                  <span>
                    {activeProvider.name === 'Custom' ? 'Custom' : activeProvider.name} ·{' '}
                    {state.tutorMode}
                  </span>
                  <ChevronDown size={14} />
                </button>
                {modeMenuOpen && (
                  <div className="dropdown-menu">
                    {TUTOR_MODES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`dropdown-item ${state.tutorMode === m ? 'active' : ''}`}
                        onClick={() => {
                          updateState({ tutorMode: m });
                          setModeMenuOpen(false);
                        }}
                      >
                        <span>{m}</span>
                        {state.tutorMode === m && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="pill-dark-btn"
              onClick={() => handleStartQuiz()}
            >
              <FileEdit size={14} />
              <span>Buat Kuis</span>
            </button>
          </div>
        </header>

        {/* TAB: CHAT & QUIZ */}
        {state.activeTab === 'chat' && (
          <>
            <div className="chat-scroll-area">
              <div className="chat-stream">
                {activeConv?.messages?.map((msg) =>
                  msg.role === 'user' ? (
                    <div key={msg.id} className="msg-row-user">
                      <div className="user-bubble">{msg.content}</div>
                    </div>
                  ) : (
                    <div key={msg.id} className="msg-row-ai">
                      <article className="ai-card">
                        <div className="ai-card-header">
                          <div className="ai-card-identity">
                            <img src="/logo.png" alt="" className="ai-card-logo" />
                            <span className="ai-card-name">NORTH · Tutor AI</span>
                          </div>
                          <div className="ai-card-actions">
                            <button
                              type="button"
                              className="ai-mini-btn"
                              onClick={() => handleCopyMessage(msg)}
                            >
                              <Copy size={13} />
                              <span>{copiedId === msg.id ? 'Tersalin' : 'Salin'}</span>
                            </button>
                            <button
                              type="button"
                              className="ai-mini-btn"
                              onClick={() => handleSaveMaterial(msg)}
                            >
                              <Bookmark size={13} />
                              <span>Simpan</span>
                            </button>
                          </div>
                        </div>

                        <MarkdownView content={msg.content} />

                        {msg.nextStep && (
                          <div className="ai-next-step-box">
                            <div>
                              <strong>Langkah berikut:</strong> {msg.nextStep}
                            </div>
                            <div className="ai-next-step-model">
                              Model: {msg.modelLabel || state.tutorMode.toLowerCase()}
                            </div>
                          </div>
                        )}
                      </article>
                    </div>
                  )
                )}

                {activeConv?.isQuiz && activeConv?.quiz && (
                  <QuizCard
                    quiz={activeConv.quiz}
                    onComplete={handleQuizComplete}
                  />
                )}

                {isSending && (
                  <div className="msg-row-ai">
                    <div className="ai-card" style={{ padding: '16px 22px' }}>
                      <div className="ai-card-identity">
                        <img src="/logo.png" alt="" className="ai-card-logo" />
                        <span className="ai-card-name">NORTH sedang menyusun jawaban…</span>
                      </div>
                    </div>
                  </div>
                )}

                {chatError && (
                  <div className="msg-row-ai">
                    <div className="ai-card" style={{ padding: '14px 20px' }}>
                      <div className="ai-error-banner">{chatError}</div>
                    </div>
                  </div>
                )}

                {activeConv?.messages?.length === 0 && !activeConv?.isQuiz && (
                  <div className="msg-row-ai" style={{ marginTop: 28 }}>
                    <div className="ai-card">
                      <div className="ai-card-header">
                        <div className="ai-card-identity">
                          <img src="/logo.png" alt="" className="ai-card-logo" />
                          <span className="ai-card-name">NORTH · Tutor AI</span>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: 14, color: '#334155', lineHeight: 1.6 }}>
                        Tulis topik yang ingin kamu pahami hari ini, atau klik{' '}
                        <strong>Buat Kuis</strong> di pojok kanan atas untuk langsung latihan soal.
                      </p>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>

            <form className="composer-dock" onSubmit={handleSendMessage}>
              <div className="composer-box">
                <input
                  type="text"
                  className="composer-input"
                  placeholder="Tanya NORTH apa saja..."
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                />
                <button
                  type="submit"
                  className="composer-send-btn"
                  disabled={!composerText.trim() || isSending}
                  aria-label="Kirim"
                >
                  <ArrowRight size={17} />
                </button>
              </div>
            </form>
          </>
        )}

        {/* TAB: PROGRES BELAJAR (bagian ui progers.jpeg) */}
        {state.activeTab === 'progress' && (
          <div className="progress-scroll-area">
            <div className="progress-card">
              <div className="progress-head">
                <div>
                  <h2 className="progress-title">
                    {selectedTopicObj?.percent >= 85
                      ? 'Sebentar lagi mencapai Puncak'
                      : 'Kamu sudah melewati Base Camp'}
                  </h2>
                  <p className="progress-subtitle">
                    Ringkasan pemahamanmu {progressRange.toLowerCase()}
                  </p>
                </div>

                <select
                  className="topic-select"
                  value={selectedTopicObj?.name || ''}
                  onChange={(e) => setSelectedTopicName(e.target.value)}
                >
                  {state.progress.topics.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <MountainProgress topic={selectedTopicObj} />

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-value">
                    {formatMinutes(state.progress.studyMinutes)}
                  </div>
                  <div className="stat-label">Waktu belajar</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">
                    {state.progress.streakDays} dari {state.progress.totalWindowDays} hari
                  </div>
                  <div className="stat-label">Konsistensi jalur</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{quizAccuracyPct}%</div>
                  <div className="stat-label">Akurasi kuis</div>
                </div>
              </div>

              <h3 className="topics-section-title">Topik Belajar</h3>
              <div className="topic-rows">
                {state.progress.topics.map((t) => (
                  <div key={t.name} className="topic-row">
                    <div className="topic-row-meta">
                      <strong>{t.name}</strong> · {formatMinutes(t.minutes)} · Akurasi kuis{' '}
                      {t.quizAccuracy}%
                    </div>
                    <div className="topic-row-right">
                      <div className="topic-bar-track">
                        <div
                          className="topic-bar-fill"
                          style={{ width: `${t.percent}%` }}
                        />
                      </div>
                      <span className="topic-pct">{t.percent}%</span>
                      <button
                        type="button"
                        className="topic-open-btn"
                        onClick={() => handleNewChat(t.name)}
                      >
                        <span>Buka</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: PROFIL BELAJAR */}
        {state.activeTab === 'profile' && (
          <div className="progress-scroll-area">
            <div className="inner-panel-card">
              <div className="progress-head" style={{ marginBottom: 18 }}>
                <div>
                  <h2 className="progress-title">Profil Belajar</h2>
                  <p className="progress-subtitle">
                    Preferensi ini dipakai NORTH untuk menyesuaikan penjelasan dan kuis.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-dark-solid"
                  onClick={() => {
                    setOnbStep(0);
                    updateState({ screen: 'onboarding' });
                  }}
                >
                  Ubah Onboarding
                </button>
              </div>

              <div className="settings-row">
                <span>Topik fokus</span>
                <strong>{(state.profile.topics || []).join(', ') || 'Belum dipilih'}</strong>
              </div>
              <div className="settings-row">
                <span>Tingkat saat ini</span>
                <strong>{state.profile.level}</strong>
              </div>
              <div className="settings-row">
                <span>Tujuan belajar</span>
                <strong>{state.profile.goal}</strong>
              </div>
              <div className="settings-row">
                <span>Gaya penjelasan</span>
                <strong>{state.profile.style}</strong>
              </div>
              <div className="settings-row">
                <span>Target harian</span>
                <strong>{state.profile.dailyMinutes}</strong>
              </div>
            </div>
          </div>
        )}

        {/* TAB: SAVED MATERIALS */}
        {state.activeTab === 'saved' && (
          <div className="progress-scroll-area">
            <div className="inner-panel-card">
              <h2 className="progress-title" style={{ marginBottom: 4 }}>
                Saved Materials
              </h2>
              <p className="progress-subtitle" style={{ marginBottom: 18 }}>
                Ringkasan dan penjelasan penting yang kamu simpan dari sesi chat.
              </p>

              {state.savedMaterials.length === 0 ? (
                <p style={{ fontSize: 14, color: '#475569' }}>
                  Belum ada materi tersimpan. Klik tombol <strong>Simpan</strong> di pojok kanan
                  atas kartu jawaban Tutor AI untuk menyimpannya di sini.
                </p>
              ) : (
                state.savedMaterials.map((item) => (
                  <div key={item.id} className="saved-card-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                      }}
                    >
                      <strong>{item.title}</strong>
                      <button
                        type="button"
                        className="ai-mini-btn"
                        onClick={() =>
                          updateState((prev) => ({
                            ...prev,
                            savedMaterials: prev.savedMaterials.filter((x) => x.id !== item.id),
                          }))
                        }
                      >
                        <Trash2 size={13} />
                        <span>Hapus</span>
                      </button>
                    </div>
                    <MarkdownView content={item.content} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
