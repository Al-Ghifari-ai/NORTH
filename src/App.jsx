import React, { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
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
  ArrowUp,
  ArrowDown,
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
  Search,
  ExternalLink,
  Download,
  RefreshCw,
  X,
  ShieldCheck,
  Edit3,
  Camera,
  Globe,
  RotateCw,
  Square,
  Paperclip,
  Image as ImageIcon,
  FileText,
  FolderOpen,
  ThumbsUp,
  ThumbsDown,
  Layers,
  Network,
  GraduationCap,
  FileDown,
  Command,
  Wand2,
  Compass,
} from 'lucide-react';
import { loadState, saveState, resetState, todayISO, saveMediaAsset, loadMediaAsset } from './storage.js';
import { PROVIDERS, getProvider, callAI, testProviderConnection, fetchAvailableModels, cliCheckStatus, cliStartLogin, cliSubmitLoginCode } from './providers.js';
import {
  buildTutorSystemPrompt,
  buildQuizSystemPrompt,
  extractNextStep,
  extractInlineQuiz,
  extractOffTopic,
  extractTopicTag,
  buildOnboardingAnalysisPrompt,
} from './prompts.js';
import { LANGUAGES, getLangCode, t, getOnboardingSteps, getOffTopicReminders, translateProfileValue } from './i18n.js';
import MarkdownView from './markdown.jsx';
import MountainProgress from './MountainProgress.jsx';
import QuizCard from './QuizCard.jsx';
import ProvidersHub from './ProvidersHub.jsx';
import { APP_VERSION, checkForUpdate, downloadAndInstallUpdate, fetchVersionReleaseNotes } from './updater.js';
import { extractDocumentContent } from './docParser.js';
import FocusTimerWidget from './FocusTimerWidget.jsx';
import FlashcardsView from './FlashcardsModal.jsx';
import MindMapModal, { buildMindMapFromMarkdown } from './MindMapModal.jsx';
import { exportStudySheetPdf, exportStudySheetMarkdown } from './studySheetExport.js';
import SkillsModal from './SkillsModal.jsx';
import {
  DEFAULT_SKILLS,
  buildActiveSkillsPrompt,
  runAgenticResearch,
  detectSkillCreationIntent,
  autoCreateSkillFromPrompt,
} from './agentEngine.js';

const GITHUB_URL = 'https://github.com/Al-Ghifari-ai/NORTH';

// v0.6.7.4 — pemilih topik liquid glass (pengganti <select> native yang kaku)
function TopicGlassSelect({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button type="button" className={`topic-select ${open ? 'is-open' : ''}`} onClick={() => setOpen((prev) => !prev)}>
        <span>{value || options[0] || '-'}</span>
        <ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
      </button>
      {open && (
        <div className="topic-glass-menu anim-ai-rise">
          {options.map((opt) => (
            <button key={opt} type="button" className={`topic-glass-opt ${opt === value ? 'active' : ''}`}
              onClick={() => { onChange({ target: { value: opt } }); setOpen(false); }}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const PROVIDER_ROWS = [
  ['openai', 'claude', 'gemini'],
  ['deepseek', 'openrouter', 'mistral'],
  ['nvidia', 'kimi', 'glm'],
  ['codex', 'claudecode', 'antigravity'],
  ['opencode', 'commandcode', 'ollama'],
  ['lmstudio', 'custom'],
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

const TUTOR_MODES = [
  { id: 'practice', key: 'modePractice' },
  { id: 'stepByStep', key: 'modeStepByStep' },
  { id: 'concise', key: 'modeConcise' },
  { id: 'analogy', key: 'modeAnalogy' },
  { id: 'deepResearch', key: 'modeDeepResearch' },
];
const AVATAR_COLORS = ['#1d4ed8', '#0f766e', '#7c3aed', '#be185d', '#b45309', '#0f172a'];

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
        explanation: 'Reaksi gelap memanfaatkan ATP dan NADPH di dalam stroma untuk membentuk glukosa.',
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
        explanation: 'Supervised learning memetakan input ke output menggunakan data dan label yang diketahui.',
      },
      {
        question: 'Tahap saat model terlatih digunakan untuk memprediksi data baru disebut...',
        options: ['Tokenization', 'Overfitting', 'Inference', 'Backpropagation'],
        correctIndex: 2,
        explanation: 'Inference menjalankan model terlatih pada data baru untuk menghasilkan prediksi.',
      },
      {
        question: 'Metrik mana yang diprioritaskan agar email penting tidak salah masuk ke folder spam?',
        options: ['Precision', 'Recall', 'Loss function', 'Epoch'],
        correctIndex: 0,
        explanation: 'Precision tinggi menekan jumlah prediksi positif palsu (false positive).',
      },
    ],
  },
};

function formatMinutes(totalMin, lang = 'id') {
  const safe = Math.max(0, Math.floor(totalMin || 0));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  const hUnit = t(lang, 'hourUnit');
  const mUnit = t(lang, 'minUnit');
  if (h <= 0) return `${m} ${mUnit}`;
  return `${h} ${hUnit} ${m} ${mUnit}`;
}

function isMacOS() {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [welcomeBtnPhase, setWelcomeBtnPhase] = useState('idle');
  const [welcomeLangOpen, setWelcomeLangOpen] = useState(false); // 'idle' | 'launching'
  const [onbStep, setOnbStep] = useState(0);
  const [onboardingOrigin, setOnboardingOrigin] = useState('setup');
  const [dragConvId, setDragConvId] = useState(null);
  const [dragOverConvId, setDragOverConvId] = useState(null);
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [composerText, setComposerText] = useState('');
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isMakingQuiz, setIsMakingQuiz] = useState(false);
  const [quizSetupOpen, setQuizSetupOpen] = useState(false);
  const [quizSetupTopic, setQuizSetupTopic] = useState('');
  const [quizSetupCount, setQuizSetupCount] = useState(10);
  const [quizSetupDiff, setQuizSetupDiff] = useState('Sedang');
  const [chatError, setChatError] = useState('');
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const [progressRange, setProgressRange] = useState('range7d');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [connTesting, setConnTesting] = useState(false);
  const [connStatus, setConnStatus] = useState(null);
  const [modelRefreshing, setModelRefreshing] = useState(false);
  const [cliStatus, setCliStatus] = useState(null);
  const [cliBusy, setCliBusy] = useState(false); // { ok, msg } | null
  const [editingAccount, setEditingAccount] = useState(false);
  const [acctNameDraft, setAcctNameDraft] = useState('');
  const [acctBioDraft, setAcctBioDraft] = useState('');
  const [acctColorDraft, setAcctColorDraft] = useState('#1d4ed8');
  const [acctPhotoDraft, setAcctPhotoDraft] = useState('');
  const avatarFileInputRef = useRef(null);
  const bgFileInputRef = useRef(null);
  const [selectedTopicName, setSelectedTopicName] = useState(
    () => loadState().progress.topics[0]?.name || ''
  );
  const [settingsTab, setSettingsTab] = useState('umum');
  const [toastMsg, setToastMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [savedAnimId, setSavedAnimId] = useState(null);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateInstalling, setUpdateInstalling] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(0);
  const [updatePhase, setUpdatePhase] = useState('');
  const [updateStatusMsg, setUpdateStatusMsg] = useState('');

  const chatEndRef = useRef(null);
  const composerInputRef = useRef(null);
  const searchInputRef = useRef(null);

  const lang = getLangCode(state.settings.language || state.settings.uiLanguage);
  const [editingConvId, setEditingConvId] = useState(null);
  const [editingConvTitle, setEditingConvTitle] = useState('');
  const [setupCodeOpen, setSetupCodeOpen] = useState(false);
  const [setupCodeDraft, setSetupCodeDraft] = useState('');
  const [setupCodeBusy, setSetupCodeBusy] = useState(false);
  const lastStudyTouchRef = useRef(Date.now());
  const quizStartTimeRef = useRef(null);
  const lastReminderIdxRef = useRef(-1);
  const activeReqIdRef = useRef(0);
  const [attachments, setAttachments] = useState([]);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [whatsNewDismissed, setWhatsNewDismissed] = useState(false);
  const [whatsNewItems, setWhatsNewItems] = useState([
    'Sistem Agentic Belajar baru: Web Search live, Deep Search multi-sumber dengan sitasi otomatis, dan NORTH Agent Skills (termasuk Auto-Create Skill dari chat atau modal Skills).',
    'Ilustrasi gunung Progres kini berubah suasana otomatis (Pagi Sunrise, Siang, Malam Berbintang) dengan bentuk gunung asli NORTH 100% identik.',
    'Timer Fokus didesain ulang dengan Liquid Glass penuh & bel selesai yang lembut (suara latar aneh dihapus), plus ekstraksi PDF native di Rust agar modul belajar langsung terbaca.',
    'Menu lampiran Liquid Glass, teks Dark Mode jauh lebih tajam di wallpaper warna-warni, bubble chat user netral & rapi, sidebar lebih lega (menu Profil digabung ke Akun Saya, chip terpotong dihapus), dan notifikasi update muncul instan saat buka aplikasi.',
  ]);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);
  const [searchMode, setSearchMode] = useState('off');
  const [agentSteps, setAgentSteps] = useState([]);
  const [customBgRenderUrl, setCustomBgRenderUrl] = useState('');
  const [mindMapData, setMindMapData] = useState(null);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [spotlightQuery, setSpotlightQuery] = useState('');
  const spotlightInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);
  const composerDockRef = useRef(null);
  const pendingFlyIdRef = useRef(null);
  const lastComposerRectRef = useRef(null);
  const mac = isMacOS();
  const modKey = mac ? '⌘' : 'Ctrl';

  // Persist state to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Apply REAL Dark / Light / System theme + RTL for Arabic
  useEffect(() => {
    const themeSetting = state.settings.theme;
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const dark =
        themeSetting === 'Gelap' ||
        (themeSetting === 'Sistem' && Boolean(mq?.matches));
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    };

    applyTheme();
    mq?.addEventListener?.('change', applyTheme);
    return () => mq?.removeEventListener?.('change', applyTheme);
  }, [state.settings.theme]);

  // v0.6.6.1 — FLIP: bubble user "terbang" dari composer ke posisinya di chat
  useEffect(() => {
    const flyId = pendingFlyIdRef.current;
    if (!flyId) return;
    pendingFlyIdRef.current = null;
    const row = document.querySelector(`[data-msg-id="${flyId}"]`);
    const bubble = row?.querySelector('.user-bubble');
    const from = lastComposerRectRef.current;
    if (!row || !bubble || !from) return;
    const b = bubble.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (b.left + b.width / 2);
    const dy = from.top + from.height / 2 - (b.top + b.height / 2);
    if (Math.abs(dx) > 1200 || Math.abs(dy) > 1200) return;
    bubble.style.setProperty('--fly-dx', `${dx}px`);
    bubble.style.setProperty('--fly-dy', `${dy}px`);
    row.classList.remove('anim-user-slide');
    row.classList.add('anim-user-fly');
    const clear = () => row.classList.remove('anim-user-fly');
    bubble.addEventListener('animationend', clear, { once: true });
  }, [state.conversations]);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  // Convert custom 4K dataUrl into a lightweight blob: URL so WebView2/WKWebView never drops large CSS variables
  useEffect(() => {
    const customBg = state.settings?.customBgDataUrl;
    if (!customBg || customBg === 'idb://custom_bg') {
      setCustomBgRenderUrl('');
      document.documentElement.style.removeProperty('--custom-bg-image');
      document.documentElement.style.removeProperty('--custom-bg-hue');
      document.documentElement.removeAttribute('data-custom-bg');
      return;
    }

    let revokedUrl = '';
    let active = true;
    (async () => {
      try {
        const res = await fetch(customBg);
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(objUrl);
          return;
        }
        revokedUrl = objUrl;
        setCustomBgRenderUrl(objUrl);
        document.documentElement.style.setProperty('--custom-bg-image', `url("${objUrl}")`);
        document.documentElement.setAttribute('data-custom-bg', 'true');
        if (state.settings?.customBgHue) {
          document.documentElement.style.setProperty('--custom-bg-hue', String(state.settings.customBgHue));
        } else {
          const probe = new Image();
          probe.onload = () => {
            const h = extractCleanWallpaperHue(probe);
            if (h && active) {
              document.documentElement.style.setProperty('--custom-bg-hue', h);
              updateState((prev) => ({
                ...prev,
                settings: { ...prev.settings, customBgHue: h },
              }));
            }
          };
          probe.src = objUrl;
        }
      } catch {
        if (!active) return;
        setCustomBgRenderUrl(customBg);
        document.documentElement.style.setProperty('--custom-bg-image', `url("${customBg}")`);
        document.documentElement.setAttribute('data-custom-bg', 'true');
      }
    })();

    return () => {
      active = false;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [state.settings?.customBgDataUrl]);

  // Dynamically load live release notes for What's New modal so every update displays fresh notes
  useEffect(() => {
    if (whatsNewDismissed || state.lastSeenVersion === APP_VERSION) return;
    let alive = true;
    fetchVersionReleaseNotes(APP_VERSION).then((bullets) => {
      if (alive && Array.isArray(bullets) && bullets.length > 0) {
        setWhatsNewItems(bullets);
      }
    });
    return () => {
      alive = false;
    };
  }, [whatsNewDismissed, state.lastSeenVersion]);

  // Global Working Keyboard Shortcuts (Windows Ctrl + macOS ⌘)
  useEffect(() => {
    function onKeyDown(e) {
      const mod = mac ? e.metaKey : e.ctrlKey;

      if (e.key === 'Escape') {
        setModeMenuOpen(false);
        setRangeMenuOpen(false);
        if (searchOpen && !searchQuery) setSearchOpen(false);
        if (composerExpanded && !composerText) setComposerExpanded(false);
        if (state.screen === 'settings') {
          setState((p) => ({ ...p, screen: 'app' }));
        }
        return;
      }

      if (!mod) return;
      const k = e.key.toLowerCase();

      if (k === 'n') {
        e.preventDefault();
        handleNewChat();
      } else if (k === 'k') {
        e.preventDefault();
        if (state.screen === 'app') {
          setState((p) => ({ ...p, activeTab: 'chat' }));
          setComposerExpanded(true);
          setTimeout(() => composerInputRef.current?.focus(), 40);
        }
      } else if (k === 'b') {
        e.preventDefault();
        if (state.screen === 'app') {
          setState((p) => ({ ...p, sidebarCollapsed: !p.sidebarCollapsed }));
        }
      } else if (k === ',') {
        e.preventDefault();
        if (state.screen === 'app' || state.screen === 'settings') {
          setState((p) => ({ ...p, screen: p.screen === 'settings' ? 'app' : 'settings' }));
        }
      } else if (k === 'q' && e.shiftKey) {
        e.preventDefault();
        if (state.screen === 'app') openQuizSetupModal();
      } else if (k === '1' && state.screen === 'app') {
        e.preventDefault();
        setState((p) => ({ ...p, activeTab: 'chat' }));
      } else if (k === '2' && state.screen === 'app') {
        e.preventDefault();
        setState((p) => ({ ...p, activeTab: 'account' }));
      } else if (k === '3' && state.screen === 'app') {
        e.preventDefault();
        setState((p) => ({ ...p, activeTab: 'progress' }));
      } else if (k === '4' && state.screen === 'app') {
        e.preventDefault();
        setState((p) => ({ ...p, activeTab: 'saved' }));
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mac, state.screen, searchOpen, searchQuery, composerExpanded, composerText]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.activeConversationId, state.conversations, isSending]);

  const activeProvider = getProvider(state.providerId);
  const activeApiKey = state.apiKeys[state.providerId] || '';
  const detectedForProvider = state.detectedModels?.[state.providerId] || [];
  const availableModels =
    detectedForProvider.length > 0
      ? detectedForProvider
      : activeProvider.models && activeProvider.models.length > 0
        ? activeProvider.models
        : activeProvider.defaultModel
          ? [activeProvider.defaultModel]
          : [];
  const activeModel =
    state.selectedModels?.[state.providerId] ||
    (state.providerId === 'custom' || state.providerId === 'ollama' || state.providerId === 'lmstudio'
      ? state.customConfig.model || availableModels[0] || activeProvider.defaultModel
      : availableModels[0] || activeProvider.defaultModel);

  const activeConv =
    state.conversations.find((c) => c.id === state.activeConversationId) ||
    state.conversations[0];

  const activeSkills =
    Array.isArray(state.skills) && state.skills.length > 0 ? state.skills : DEFAULT_SKILLS;
  const enabledSkillsCount = activeSkills.filter((s) => s.enabled).length;
  const flashcardsList = Array.isArray(state.flashcards) ? state.flashcards : [];
  const dueFlashcardsCount = flashcardsList.filter((c) => !c.nextReviewAt || c.nextReviewAt <= Date.now()).length;
  const isDarkTheme =
    state.settings?.theme === 'dark' ||
    (state.settings?.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const filteredConvs = state.conversations.filter((c) => {
    return (
      !searchQuery.trim() ||
      c.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
    );
  });

  // Intentional Quick Ask Spotlight shortcut (Ctrl+Shift+K / Cmd+Shift+K only — never Alt+Space on Windows)
  useEffect(() => {
    const onSpotlightKey = (e) => {
      if (state.screen !== 'app') return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((prev) => {
          const next = !prev;
          if (next) setTimeout(() => spotlightInputRef.current?.focus(), 40);
          return next;
        });
      } else if (e.key === 'Escape' && spotlightOpen) {
        setSpotlightOpen(false);
      }
    };
    window.addEventListener('keydown', onSpotlightKey);
    return () => window.removeEventListener('keydown', onSpotlightKey);
  }, [spotlightOpen, state.screen]);

  function handleLogFocusMinutes(mins) {
    const today = todayISO();
    updateState((prev) => {
      const days = (prev.progress.activeDays || []).includes(today)
        ? prev.progress.activeDays
        : [...(prev.progress.activeDays || []).slice(-29), today];
      return {
        ...prev,
        progress: {
          ...prev.progress,
          studyMinutes: (prev.progress.studyMinutes || 0) + mins,
          activeDays: days,
        },
      };
    });
  }

  function handleCreateFlashcardsFromMsg(msg) {
    const raw = String(msg?.content || '');
    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    const topic = activeConv?.topic || state.profile?.topics?.[0] || 'Umum';
    const stripMd = (s) =>
      String(s || '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/_([^_]+)_/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^#+\s*/, '')
        .trim();
    const skipTermRe = /^(?:orang\s+[a-z0-9]|menit\s+\d|langkah\s+\d|hari\s+\d|contoh|catatan|tips|peringatan|ringkasan|kesimpulan|tujuan|target)$/i;
    const generated = [];
    for (const line of lines) {
      const m = line.match(/^(?:[-*•]|\d+\.)\s+\*\*([^*]{3,80})\*\*[:\s—–-]+(.{10,260})/);
      if (m && generated.length < 6) {
        const cleanTerm = stripMd(m[1]).replace(/[:：\s]+$/, '').trim();
        const cleanAns = stripMd(m[2]);
        if (!cleanTerm || cleanTerm.length < 3 || skipTermRe.test(cleanTerm) || cleanAns.length < 10) {
          continue;
        }
        const front = cleanTerm.endsWith('?')
          ? cleanTerm
          : `Jelaskan konsep: ${cleanTerm}`;
        generated.push({
          id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          topic,
          front,
          back: cleanAns,
          intervalDays: 1,
          ease: 2.5,
          nextReviewAt: Date.now(),
        });
      }
    }
    if (generated.length === 0) {
      const summary = raw.replace(/[#*`]/g, '').trim().slice(0, 260);
      generated.push({
        id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        topic,
        front: `Ringkas konsep utama dari "${activeConv?.title || topic}"`,
        back: summary || 'Tinjau kembali catatan utama pada percakapan ini.',
        intervalDays: 1,
        ease: 2.5,
        nextReviewAt: Date.now(),
      });
    }
    updateState((prev) => ({
      ...prev,
      flashcards: [...generated, ...(prev.flashcards || [])],
    }));
    showToast?.(`${generated.length} Flashcard ditambahkan ke dek ulasan!`);
  }

  function handleReviewFlashcard(cardId, quality) {
    updateState((prev) => ({
      ...prev,
      flashcards: (prev.flashcards || []).map((c) => {
        if (c.id !== cardId) return c;
        const prevInt = c.intervalDays || 1;
        const prevEase = c.ease || 2.5;
        let nextInt = 1;
        if (quality <= 1) nextInt = 0;
        else if (quality === 3) nextInt = Math.max(1, Math.round(prevInt * 1.2));
        else if (quality === 4) nextInt = Math.max(2, Math.round(prevInt * 2.2));
        else nextInt = Math.max(4, Math.round(prevInt * 3.2));
        const nextEase = Math.max(1.3, prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
        return {
          ...c,
          intervalDays: Math.max(1, nextInt),
          ease: nextEase,
          nextReviewAt: nextInt === 0 ? Date.now() + 10 * 60 * 1000 : Date.now() + nextInt * 86400 * 1000,
        };
      }),
    }));
  }

  function handleAddManualFlashcard({ front, back, topic }) {
    const card = {
      id: `fc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      topic: topic || 'Umum',
      front,
      back,
      intervalDays: 1,
      ease: 2.5,
      nextReviewAt: Date.now(),
    };
    updateState((prev) => ({ ...prev, flashcards: [card, ...(prev.flashcards || [])] }));
    showToast?.('Flashcard tersimpan');
  }

  function handleDeleteFlashcard(cardId) {
    updateState((prev) => ({
      ...prev,
      flashcards: (prev.flashcards || []).filter((c) => c.id !== cardId),
    }));
  }

  function handleToggleSkill(skillId) {
    updateState((prev) => {
      const base = Array.isArray(prev.skills) && prev.skills.length ? prev.skills : DEFAULT_SKILLS;
      return {
        ...prev,
        skills: base.map((s) => (s.id === skillId ? { ...s, enabled: !s.enabled } : s)),
      };
    });
  }

  function handleAddSkill(newSkill) {
    updateState((prev) => {
      const base = Array.isArray(prev.skills) && prev.skills.length ? prev.skills : DEFAULT_SKILLS;
      return {
        ...prev,
        skills: [newSkill, ...base],
      };
    });
  }

  function handleDeleteSkill(skillId) {
    updateState((prev) => {
      const base = Array.isArray(prev.skills) && prev.skills.length ? prev.skills : DEFAULT_SKILLS;
      return {
        ...prev,
        skills: base.filter((s) => s.id !== skillId),
      };
    });
  }

  async function quickCallAIForSkill(promptText) {
    return callAI({
      providerId: state.providerId,
      apiKey: activeApiKey,
      customConfig: state.customConfig,
      modelOverride: activeModel,
      effort: 'low',
      systemPrompt: 'Kamu adalah perancang NORTH Agent Skill. Jawab HANYA JSON valid tanpa markdown.',
      messages: [{ role: 'user', content: promptText }],
    });
  }

  const selectedTopicObj =
    state.progress.topics.find((tItem) => tItem.name === selectedTopicName) ||
    state.progress.topics[0] ||
    null;

  useEffect(() => {
    const list = state.progress.topics || [];
    if (list.length === 0) {
      if (selectedTopicName) setSelectedTopicName('');
    } else if (!list.some((tItem) => tItem.name === selectedTopicName)) {
      setSelectedTopicName(list[0].name);
    }
  }, [state.progress.topics, selectedTopicName]);

  function updateState(patch) {
    setState((prev) => (typeof patch === 'function' ? patch(prev) : { ...prev, ...patch }));
  }

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2200);
  }

  function ensureTopicInProgress(topicsList, topicName) {
    if (!topicName) return topicsList;
    if (topicsList.some((x) => x.name.toLowerCase() === topicName.toLowerCase())) {
      return topicsList;
    }
    return [
      ...topicsList,
      {
        name: topicName,
        peak: `${topicName} Lanjut`,
        baseLabel: `Dasar ${topicName}`,
        midLabel: 'Konsep Fundamental',
        percent: 0,
        minutes: 0,
        quizAccuracy: 0,
        quizCount: 0,
      },
    ];
  }

  function handleWelcomeStart() {
    if (welcomeBtnPhase !== 'idle') return;
    setWelcomeBtnPhase('launching');
    setTimeout(() => {
      updateState({ screen: 'provider' });
      setWelcomeBtnPhase('idle');
    }, 540);
  }

  function applyResolvedModels(providerId, workingModel, modelsList) {
    const cleanList = Array.isArray(modelsList) ? modelsList.filter(Boolean) : [];
    const chosen = workingModel || cleanList[0] || '';
    updateState((prev) => {
      const next = {
        ...prev,
        detectedModels: {
          ...(prev.detectedModels || {}),
          ...(cleanList.length > 0 ? { [providerId]: cleanList } : {}),
        },
        selectedModels: {
          ...(prev.selectedModels || {}),
          ...(chosen ? { [providerId]: chosen } : {}),
        },
      };
      if (chosen && (providerId === 'custom' || providerId === 'ollama' || providerId === 'lmstudio')) {
        next.customConfig = { ...prev.customConfig, model: chosen };
      }
      return next;
    });
  }

  async function refreshCliStatus(kind) {
    if (!kind) return;
    setCliBusy(true);
    try {
      const res = await cliCheckStatus(kind);
      setCliStatus({ kind, ...res });
      if (res.loggedIn && res.models?.length > 0) {
        const pid = kind;
        const cur = state.selectedModels?.[pid];
        applyResolvedModels(pid, cur && res.models.includes(cur) ? cur : res.models[0], res.models);
      }
    } catch (err) {
      const msg = typeof err === 'string' ? err : err?.message || 'Gagal memeriksa CLI';
      setCliStatus({ kind, installed: false, loggedIn: false, models: [], message: msg });
    } finally {
      setCliBusy(false);
    }
  }

  async function handleCliLogin(kind) {
    if (cliBusy) return;
    setCliBusy(true);
    setConnStatus(null);
    try {
      const msg = await cliStartLogin(kind);
      setConnStatus({ ok: true, msg });
      await refreshCliStatus(kind);
    } catch (err) {
      const msg = typeof err === 'string' ? err : err?.message || 'Login CLI gagal';
      setConnStatus({ ok: false, msg });
    } finally {
      setCliBusy(false);
    }
  }

  useEffect(() => {
    const prov = getProvider(state.providerId);
    if (state.screen === 'provider' && prov.type === 'cli') {
      refreshCliStatus(prov.cliKind);
    } else {
      setCliStatus(null);
    }
  }, [state.screen, state.providerId]);

  async function handleTestConnection() {
    if (connTesting) return;
    setConnTesting(true);
    setConnStatus(null);
    try {
      const result = await testProviderConnection({
        providerId: state.providerId,
        apiKey: activeApiKey,
        customConfig: state.customConfig,
        modelOverride:
          state.providerId === 'custom' || state.providerId === 'ollama' || state.providerId === 'lmstudio'
            ? state.customConfig.model
            : activeModel,
      });
      applyResolvedModels(state.providerId, result.model, result.models);
      const count = result.models?.length || 1;
      setConnStatus({
        ok: true,
        msg: `${t(lang, 'connSuccess')} · ${count} model · ${result.model}`,
      });
    } catch (err) {
      setConnStatus({ ok: false, msg: err?.message || t(lang, 'connFailed') });
    } finally {
      setConnTesting(false);
    }
  }

  async function handleRefreshModels() {
    if (modelRefreshing) return;
    setModelRefreshing(true);
    try {
      const models = await fetchAvailableModels({
        providerId: state.providerId,
        apiKey: activeApiKey,
        customConfig: state.customConfig,
        timeoutMs: 12000,
      });
      if (models.length > 0) {
        const keepCurrent = activeModel && models.includes(activeModel) ? activeModel : models[0];
        applyResolvedModels(state.providerId, keepCurrent, models);
      }
    } catch (err) {
      setConnStatus({ ok: false, msg: err?.message || t(lang, 'connFailed') });
    } finally {
      setModelRefreshing(false);
    }
  }

  async function handleContinueProvider() {
    const pid = state.providerId;
    const isLocalOrCustom = pid === 'custom' || pid === 'ollama' || pid === 'lmstudio';
    const hasKeyOrUrl = activeProvider.type === 'cli' ? true : isLocalOrCustom ? Boolean(state.customConfig.baseUrl?.trim()) : Boolean(activeApiKey.trim());
    if (hasKeyOrUrl && (!state.detectedModels?.[pid] || state.detectedModels[pid].length === 0)) {
      setConnTesting(true);
      try {
        const models = await fetchAvailableModels({
          providerId: pid,
          apiKey: activeApiKey,
          customConfig: state.customConfig,
          timeoutMs: 6000,
        });
        if (models.length > 0) {
          const userModel = isLocalOrCustom ? state.customConfig.model?.trim() : activeModel;
          const chosen = userModel && models.includes(userModel) ? userModel : models[0];
          applyResolvedModels(pid, chosen, models);
        }
      } catch {
        // Non-blocking: let user proceed even if /models is slow or restricted
      } finally {
        setConnTesting(false);
      }
    }
    updateState((prev) => ({
      ...prev,
      hasOnboarded: true,
      screen: prev.hasOnboarded ? 'app' : 'onboarding',
    }));
  }

  function handleNewChat(initialTopic = null) {
    const id = `conv-${Date.now()}`;
    const chosenTopic = initialTopic || state.profile.topics[0] || '';
    const newConv = {
      id,
      title: initialTopic ? `Belajar ${initialTopic}` : t(lang, 'newChat'),
      topic: chosenTopic,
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

  function handleSmartNewChat() {
    if (state.activeTab !== 'chat' && state.conversations.length > 0) {
      updateState({ screen: 'app', activeTab: 'chat' });
      return;
    }
    handleNewChat();
  }

  function startRenameConv(e, conv) {
    e?.stopPropagation?.();
    if (!conv) return;
    setEditingConvId(conv.id);
    setEditingConvTitle(conv.title || '');
  }

  function commitRenameConv(id) {
    const clean = editingConvTitle.trim();
    if (clean) {
      updateState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === id ? { ...c, title: clean, updatedAt: Date.now() } : c
        ),
      }));
    }
    setEditingConvId(null);
    setEditingConvTitle('');
  }

  function handleMoveConv(e, id, dir) {
    e.stopPropagation();
    updateState((prev) => {
      const idx = prev.conversations.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.conversations.length) return prev;
      const next = [...prev.conversations];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, conversations: next };
    });
  }

  async function handleSetupSubmitCode(cliKind) {
    const code = setupCodeDraft.trim();
    if (!code || setupCodeBusy) return;
    setSetupCodeBusy(true);
    setConnStatus(null);
    try {
      const msg = await cliSubmitLoginCode(cliKind, code);
      setSetupCodeDraft('');
      setSetupCodeOpen(false);
      updateState((prev) => ({
        ...prev,
        cliConnectedMap: { ...(prev.cliConnectedMap || {}), [cliKind]: true },
      }));
      await refreshCliStatus(cliKind);
      setConnStatus({ ok: true, msg: msg || t(lang, 'phConnectedReady') });
    } catch (err) {
      setConnStatus({ ok: false, msg: err?.message || String(err) });
    } finally {
      setSetupCodeBusy(false);
    }
  }

  function formatRuntimeAiError(err) {
    const raw = typeof err === 'string' ? err : err?.message || 'Gagal menghubungi penyedia AI.';
    if (raw.includes('CODEX_QUOTA_LIMIT:')) {
      const resetTime = raw.split('CODEX_QUOTA_LIMIT:')[1]?.trim();
      const base = t(lang, 'codexQuotaFreeMsg');
      return resetTime ? `${base} (Reset: ${resetTime})` : base;
    }
    return raw;
  }

  async function runAutoPromptInNewConv({ topicName, title, userPromptText, systemPromptOverride = null, hideUserBubble = false, syncProfileTopics = false }) {
    const convId = `conv-${Date.now()}`;
    const chosenTopic = topicName || state.profile.topics[0] || '';
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: userPromptText,
      timestamp: Date.now(),
    };
    const initialMessages = hideUserBubble ? [] : [userMsg];
    const newConv = {
      id: convId,
      title: title || chosenTopic,
      topic: chosenTopic,
      isQuiz: false,
      quiz: null,
      messages: initialMessages,
      pendingAutoPrompt: userPromptText,
      pendingSystemPrompt: systemPromptOverride || null,
      updatedAt: Date.now(),
    };

    updateState((prev) => {
      let topics = prev.progress.topics || [];
      if (syncProfileTopics) {
        const chosenSet = new Set((prev.profile.topics || []).map((x) => String(x || '').trim().toLowerCase()));
        topics = topics.filter(
          (tItem) =>
            chosenSet.has(String(tItem.name || '').trim().toLowerCase()) ||
            (tItem.percent > 0 && String(tItem.name || '').trim().toLowerCase() !== 'artificial intelligence')
        );
      }
      for (const tp of prev.profile.topics || []) {
        topics = ensureTopicInProgress(topics, tp);
      }
      if (chosenTopic) {
        topics = ensureTopicInProgress(topics, chosenTopic);
      }
      return {
        ...prev,
        hasOnboarded: true,
        screen: 'app',
        activeTab: 'chat',
        activeConversationId: convId,
        conversations: [newConv, ...prev.conversations],
        progress: { ...prev.progress, topics },
      };
    });
    if (chosenTopic) setSelectedTopicName(chosenTopic);

    const reqId = ++activeReqIdRef.current;
    setChatError('');
    setIsSending(true);
    try {
      const rawReply = await callAI({
        providerId: state.providerId,
        apiKey: activeApiKey,
        customConfig: state.customConfig,
        modelOverride: activeModel,
        onModelResolved: (m, list) => applyResolvedModels(state.providerId, m, list),
        effort: state.reasoningEffort,
        systemPrompt:
          systemPromptOverride ||
          buildTutorSystemPrompt(state.profile, state.tutorMode, state.reasoningEffort, lang),
        messages: [{ role: 'user', content: userPromptText }],
      });
      if (activeReqIdRef.current !== reqId) return;
      const { text: replyNoTopicTag } = extractTopicTag(rawReply, userPromptText, state.profile.topics, chosenTopic);
      const { body: bodyNoQuiz, quiz: inlineQuiz } = extractInlineQuiz(replyNoTopicTag, chosenTopic);
      const { body, nextStep } = extractNextStep(bodyNoQuiz);
      const aiMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: body || bodyNoQuiz || rawReply,
        nextStep,
        quiz: inlineQuiz || null,
        sources: researchResult?.sources || [],
        searchMode: researchResult?.mode || null,
        modelLabel: `${activeModel} · ${state.reasoningEffort}${researchResult ? (researchResult.mode === 'deep' ? ' · Deep Search' : ' · Web') : ''}`,
        timestamp: Date.now(),
      };
      const cliKindUsed = activeProvider?.type === 'cli' ? activeProvider.cliKind : null;
      updateState((prev) => ({
        ...prev,
        cliUsageCounts: cliKindUsed
          ? { ...(prev.cliUsageCounts || {}), [cliKindUsed]: (prev.cliUsageCounts?.[cliKindUsed] || 0) + 1 }
          : prev.cliUsageCounts,
        cliConnectedMap: cliKindUsed
          ? { ...(prev.cliConnectedMap || {}), [cliKindUsed]: true }
          : prev.cliConnectedMap,
        conversations: prev.conversations.map((c) =>
          c.id === convId
            ? { ...c, messages: [...initialMessages, aiMsg], pendingAutoPrompt: null, updatedAt: Date.now() }
            : c
        ),
      }));
    } catch (err) {
      if (activeReqIdRef.current !== reqId) return;
      setChatError(formatRuntimeAiError(err));
    } finally {
      if (activeReqIdRef.current === reqId) {
        setIsSending(false);
        setAgentSteps([]);
      }
    }
  }

  function handleOpenTopicAutoStart(topicName) {
    const clean = topicName || state.profile.topics[0] || '';
    if (!clean) {
      handleNewChat();
      return;
    }
    const norm = clean.toLowerCase();
    // Resume existing conversation for this topic instead of starting over!
    const existing = (state.conversations || []).find(
      (c) =>
        !c.isQuiz &&
        (c.messages || []).length > 0 &&
        ((c.topic || '').toLowerCase() === norm || (c.title || '').toLowerCase().includes(norm))
    );
    if (existing) {
      updateState({ screen: 'app', activeTab: 'chat', activeConversationId: existing.id });
      return;
    }
    runAutoPromptInNewConv({
      topicName: clean,
      title: clean,
      userPromptText: `${t(lang, 'topicAutoStartPrompt')} ${clean}`,
    });
  }

  function handleStopGeneration() {
    activeReqIdRef.current += 1;
    setIsSending(false);
    showToast?.(t(lang, 'stoppedByUser'));
  }

  async function attachImageFiles(files, sourceLabel = '') {
    let added = 0;
    for (const file of files.slice(0, 4)) {
      if (!file || !(file.type || '').startsWith('image/')) continue;
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Gagal membaca gambar'));
          reader.onload = () => {
            const raw = String(reader.result || '');
            if (!raw) return reject(new Error('Gambar kosong'));
            const img = new Image();
            img.onerror = () => resolve(raw);
            img.onload = () => {
              try {
                const maxW = 1600;
                const scale = img.width > maxW ? maxW / img.width : 1;
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                const mime = file.type === 'image/png' && file.size < 900 * 1024 ? 'image/png' : 'image/jpeg';
                resolve(canvas.toDataURL(mime, 0.88));
              } catch {
                resolve(raw);
              }
            };
            img.src = raw;
          };
          reader.readAsDataURL(file);
        });
        const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const safeName =
          file.name && file.name !== 'image.png'
            ? file.name
            : `clipboard-${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.${ext}`;
        setAttachments((prev) => [
          ...prev,
          { id: `att-${Date.now()}-${Math.random()}`, kind: 'image', name: safeName, dataUrl },
        ]);
        added += 1;
      } catch {
        // Skip unreadable image silently
      }
    }
    if (added > 0) {
      setComposerExpanded(true);
      if (sourceLabel) showToast?.(sourceLabel);
    }
    return added;
  }

  async function handleAttachImages(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setAttachMenuOpen(false);
    await attachImageFiles(files);
  }

  async function handleComposerPaste(e) {
    const cd = e.clipboardData || window.clipboardData;
    if (!cd) return;
    const imageFiles = [];
    if (cd.items && cd.items.length) {
      for (const item of Array.from(cd.items)) {
        if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
    }
    if (imageFiles.length === 0 && cd.files && cd.files.length) {
      for (const f of Array.from(cd.files)) {
        if (f.type && f.type.startsWith('image/')) imageFiles.push(f);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      await attachImageFiles(
        imageFiles,
        imageFiles.length > 1
          ? `${imageFiles.length} gambar ditempel dari clipboard`
          : 'Gambar ditempel dari clipboard'
      );
      composerInputRef.current?.focus();
    }
  }

  // Allow Ctrl+V / Cmd+V image paste anywhere in Chat view
  useEffect(() => {
    if (state.screen !== 'app' || state.activeTab !== 'chat') return;
    const onWinPaste = (e) => {
      if (e.defaultPrevented) return;
      const target = e.target;
      if (target && target.classList && target.classList.contains('composer-input')) return;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      handleComposerPaste(e);
    };
    window.addEventListener('paste', onWinPaste);
    return () => window.removeEventListener('paste', onWinPaste);
  }, [state.screen, state.activeTab]);

  async function handleAttachFiles(e, isFolder = false) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setAttachMenuOpen(false);
    if (!files.length) return;

    if (isFolder) {
      const folderName = (files[0].webkitRelativePath || files[0].name).split('/')[0] || 'Folder';
      const chunks = [];
      for (const f of files.slice(0, 12)) {
        if (f.size > 200_000) continue;
        try {
          const txt = await f.text();
          if (txt && !txt.includes('\u0000')) {
            chunks.push(`--- ${f.webkitRelativePath || f.name} ---\n${txt.slice(0, 3000)}`);
          }
        } catch {
          // skip binary files
        }
      }
      setAttachments((prev) => [
        ...prev,
        {
          id: `att-${Date.now()}-${Math.random()}`,
          kind: 'folder',
          name: `${folderName} (${files.length} file)`,
          textContent: chunks.join('\n\n').slice(0, 16000) || `Folder ${folderName} (${files.length} files)`,
        },
      ]);
      return;
    }

    for (const file of files.slice(0, 4)) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (ext === 'pdf' || ext === 'docx' || ext === 'pptx' || ext === 'xlsx') {
        showToast?.(`Membaca isi ${file.name}…`);
      }
      const parsed = await extractDocumentContent(file);
      const labelName =
        parsed.pageCount > 0 ? `${file.name} (${parsed.pageCount} hal)` : file.name;
      setAttachments((prev) => {
        const next = [
          ...prev,
          {
            id: `att-${Date.now()}-${Math.random()}`,
            kind: 'file',
            name: labelName,
            textContent: parsed.textContent,
          },
        ];
        if (Array.isArray(parsed.renderedImages) && parsed.renderedImages.length > 0) {
          for (const imgObj of parsed.renderedImages) {
            next.push({
              id: `att-${Date.now()}-${Math.random()}`,
              kind: 'image',
              name: imgObj.name,
              dataUrl: imgObj.dataUrl,
            });
          }
        }
        return next;
      });
      setComposerExpanded(true);
      if (parsed.pageCount > 0) {
        showToast?.(`${file.name} siap dianalisis (${parsed.pageCount} halaman)`);
      } else if (ext === 'docx' || ext === 'pptx' || ext === 'xlsx') {
        showToast?.(`${file.name} siap dianalisis`);
      }
    }
  }

  function handleFinishOnboardingAndAnalyze() {
    const primaryTopic = (state.profile.topics || [])[0] || '';
    const analysisPrompt = buildOnboardingAnalysisPrompt(state.profile, lang);
    runAutoPromptInNewConv({
      topicName: primaryTopic,
      title: primaryTopic || t(lang, 'newChat'),
      userPromptText: analysisPrompt,
      hideUserBubble: true,
      syncProfileTopics: true,
    });
  }

  function handleDeleteConv(e, id) {
    e.stopPropagation();
    updateState((prev) => {
      const remaining = prev.conversations.filter((c) => c.id !== id);
      if (!remaining.length) {
        const fresh = {
          id: `conv-${Date.now()}`,
          title: t(lang, 'newChat'),
          topic: prev.profile.topics[0] || '',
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

  function openQuizSetupModal(explicitTopic = null) {
    const defaultTopic =
      (typeof explicitTopic === 'string' && explicitTopic.trim()) ||
      activeConv?.topic ||
      state.profile.topics[0] ||
      '';
    setQuizSetupTopic(defaultTopic);
    setQuizSetupCount((c) => Math.max(10, Number(c) || 10));
    setQuizSetupOpen(true);
  }

  async function handleStartQuiz(explicitTopic = null, questionCount = 10, difficulty = 'Sedang') {
    quizStartTimeRef.current = Date.now();
    const safeCount = Math.max(10, Math.min(30, Number(questionCount) || 10));
    const topic =
      (typeof explicitTopic === 'string' && explicitTopic.trim()) ||
      activeConv?.topic ||
      state.profile.topics[0] ||
      'Materi Belajar';

    // STAY in the currently active conversation (never hijack to a brand-new chat!)
    const targetConvId = activeConv?.id || state.conversations[0]?.id || `conv-${Date.now()}`;
    const userPrompt = `Buatkan kuis ${safeCount} soal (${difficulty}) tentang ${topic}.`;
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: userPrompt,
      timestamp: Date.now(),
    };

    const recentContext = (activeConv?.messages || [])
      .slice(-8)
      .filter((m) => m.content)
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 1200) }));

    setQuizSetupOpen(false);
    updateState((prev) => {
      const exists = prev.conversations.some((c) => c.id === targetConvId);
      const nextConvs = exists
        ? prev.conversations.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  topic: c.topic || topic,
                  messages: [...(c.messages || []), userMsg],
                  updatedAt: Date.now(),
                }
              : c
          )
        : [
            {
              id: targetConvId,
              title: topic,
              topic,
              isQuiz: false,
              quiz: null,
              messages: [userMsg],
              updatedAt: Date.now(),
            },
            ...prev.conversations,
          ];
      return {
        ...prev,
        screen: 'app',
        activeTab: 'chat',
        activeConversationId: targetConvId,
        conversations: nextConvs,
      };
    });

    setIsMakingQuiz(true);
    setChatError('');

    let quizData = null;
    if (activeApiKey || !activeProvider.needsKey) {
      try {
        const raw = await callAI({
          providerId: state.providerId,
          apiKey: activeApiKey,
          customConfig: state.customConfig,
          modelOverride: activeModel,
          onModelResolved: (m, list) => applyResolvedModels(state.providerId, m, list),
          effort: 'medium',
          maxTokens: Math.max(2400, safeCount * 220),
          timeoutMs: 65000,
          systemPrompt: buildQuizSystemPrompt(topic, safeCount, lang, difficulty),
          messages: [
            ...recentContext,
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.35,
        });
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
            quizData = {
              title: parsed.title || `Kuis ${topic}`,
              topic: parsed.topic || topic,
              questions: parsed.questions,
            };
          }
        }
      } catch (err) {
        setChatError(formatRuntimeAiError(err));
      }
    }

    if (quizData) {
      const quizAiMsg = {
        id: `a-quiz-${Date.now()}`,
        role: 'assistant',
        content: `Kuis **${quizData.title}** (${quizData.questions.length} ${t(lang, 'quizQuestionsUnit')}) sudah siap. Jawab satu per satu untuk melihat analisis lengkapnya.`,
        quiz: quizData,
        modelLabel: `${activeModel} · ${state.reasoningEffort}`,
        timestamp: Date.now(),
      };
      updateState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === targetConvId
            ? { ...c, messages: [...(c.messages || []), quizAiMsg], updatedAt: Date.now() }
            : c
        ),
      }));
    } else if (!chatError) {
      setChatError('Gagal membuat soal kuis dari AI. Coba klik Buat Kuis lagi atau periksa koneksi penyedia AI.');
    }
    setIsMakingQuiz(false);
  }

  async function handleRetryAiMessage(targetMsgId = null) {
    if (isSending || !activeConv) return;
    const msgs = activeConv.messages || [];
    let trimmedHistory = msgs;
    if (targetMsgId) {
      const idx = msgs.findIndex((m) => m.id === targetMsgId);
      if (idx > 0) trimmedHistory = msgs.slice(0, idx);
    } else if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
      trimmedHistory = msgs.slice(0, -1);
    }
    const lastUser = [...trimmedHistory].reverse().find((m) => m.role === 'user');
    if (!lastUser) {
      if (activeConv.pendingAutoPrompt) {
        const retryPrompt = activeConv.pendingAutoPrompt;
        const retrySys = activeConv.pendingSystemPrompt || null;
        const retryTopic = activeConv.topic || state.profile.topics[0] || '';
        const reqId = ++activeReqIdRef.current;
        setChatError('');
        setIsSending(true);
        try {
          const rawReply = await callAI({
            providerId: state.providerId,
            apiKey: activeApiKey,
            customConfig: state.customConfig,
            modelOverride: activeModel,
            onModelResolved: (m, list) => applyResolvedModels(state.providerId, m, list),
            effort: state.reasoningEffort,
            systemPrompt:
              retrySys ||
              buildTutorSystemPrompt(state.profile, state.tutorMode, state.reasoningEffort, lang),
            messages: [{ role: 'user', content: retryPrompt }],
          });
          if (activeReqIdRef.current !== reqId) return;
          const { text: replyNoTopicTag } = extractTopicTag(rawReply, retryPrompt, state.profile.topics, retryTopic);
          const { body: bodyNoQuiz, quiz: inlineQuiz } = extractInlineQuiz(replyNoTopicTag, retryTopic);
          const { body, nextStep } = extractNextStep(bodyNoQuiz);
          const aiMsg = {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: body || bodyNoQuiz || rawReply,
            nextStep,
            quiz: inlineQuiz || null,
            modelLabel: `${activeModel} · ${state.reasoningEffort}`,
            timestamp: Date.now(),
          };
          updateState((prev) => ({
            ...prev,
            conversations: prev.conversations.map((c) =>
              c.id === activeConv.id
                ? { ...c, messages: [...(c.messages || []), aiMsg], pendingAutoPrompt: null, updatedAt: Date.now() }
                : c
            ),
          }));
        } catch (err) {
          if (activeReqIdRef.current !== reqId) return;
          setChatError(formatRuntimeAiError(err));
        } finally {
          if (activeReqIdRef.current === reqId) setIsSending(false);
        }
      }
      return;
    }
    await executeAiTurn(activeConv.id, activeConv.topic || state.profile.topics[0] || '', trimmedHistory, lastUser.content);
  }

  async function handleSendMessage(e) {
    e?.preventDefault();
    const text = composerText.trim();
    const curAtts = [...attachments];
    if ((!text && curAtts.length === 0) || isSending) return;

    if (text && /^buat(?:kan)?\s+kuis\b/i.test(text)) {
      const m = text.match(/tentang\s+(.+?)[.?!]?$/i);
      setComposerText('');
      openQuizSetupModal(m ? m[1].trim() : activeConv?.topic || '');
      return;
    }

    const skillGoal = detectSkillCreationIntent(text);
    if (skillGoal && curAtts.length === 0) {
      setComposerText('');
      setChatError('');
      setIsSending(true);
      const convId = activeConv.id;
      const userMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };
      const nextHistory = [...(activeConv.messages || []), userMsg];
      updateState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === convId ? { ...c, messages: nextHistory, updatedAt: Date.now() } : c
        ),
      }));
      try {
        setAgentSteps([{ id: 'sk1', label: `Merancang skill otomatis: "${skillGoal.slice(0, 42)}"…`, status: 'running' }]);
        const created = await autoCreateSkillFromPrompt(skillGoal, quickCallAIForSkill);
        handleAddSkill(created);
        const aiMsg = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: `Skill **${created.name}** berhasil dibuat dan langsung diaktifkan.\n\n- **Deskripsi:** ${created.description}\n- **Cara kerja:** ${created.instruction}\n\nKamu bisa mengatur, menonaktifkan, atau menambah skill lain kapan saja melalui menu **Skills** di sidebar.`,
          modelLabel: 'NORTH Agent · Auto-Skill',
          timestamp: Date.now(),
        };
        updateState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === convId ? { ...c, messages: [...nextHistory, aiMsg], updatedAt: Date.now() } : c
          ),
        }));
        showToast?.(`Skill "${created.name}" aktif`);
      } finally {
        setAgentSteps([]);
        setIsSending(false);
      }
      return;
    }

    setComposerText('');
    setAttachments([]);
    setChatError('');

    const dockEl = composerDockRef.current;
    lastComposerRectRef.current = dockEl ? dockEl.getBoundingClientRect() : null;

    const convId = activeConv.id;
    const convTopic = activeConv.topic || state.profile.topics[0] || '';
    const attTextBlocks = curAtts
      .filter((a) => a.textContent)
      .map((a) => `[Lampiran ${a.kind}: ${a.name}]\n${a.textContent}`)
      .join('\n\n');
    const displayContent = text || curAtts.map((a) => a.name).join(', ');
    const fullPromptContent = attTextBlocks
      ? `${displayContent}\n\n${attTextBlocks}`
      : displayContent;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: displayContent,
      fullContent: fullPromptContent,
      attachments: curAtts.map((a) => ({ id: a.id, kind: a.kind, name: a.name, dataUrl: a.dataUrl })),
      timestamp: Date.now(),
    };

    const nextHistory = [...(activeConv.messages || []), userMsg];
    const nextTitle =
      activeConv.messages.length === 0
        ? text.length > 42
          ? `${text.slice(0, 42)}…`
          : text
        : activeConv.title;

    pendingFlyIdRef.current = userMsg.id;

    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? { ...c, title: nextTitle, isQuiz: false, quiz: null, messages: nextHistory, updatedAt: Date.now() }
          : c
      ),
    }));

    await executeAiTurn(convId, convTopic, nextHistory, displayContent);
  }

  async function executeAiTurn(convId, convTopic, nextHistory, text) {
    const reqId = ++activeReqIdRef.current;
    setChatError('');
    setIsSending(true);
    setAgentSteps([]);
    let researchResult = null;
    try {
      if (searchMode === 'web' || searchMode === 'deep') {
        researchResult = await runAgenticResearch({
          query: text,
          mode: searchMode,
          onStep: (steps) => {
            if (activeReqIdRef.current === reqId) setAgentSteps(steps);
          },
        });
        if (activeReqIdRef.current !== reqId) return;
      }

      const apiMessages = nextHistory.slice(-12).map((m, idx, arr) => {
        const baseContent = m.fullContent || m.content;
        const isLastUser = idx === arr.length - 1 && m.role === 'user';
        return {
          role: m.role,
          content:
            isLastUser && researchResult?.researchContext
              ? `${baseContent}${researchResult.researchContext}`
              : baseContent,
          attachments: m.attachments,
        };
      });

      const skillsPrompt = buildActiveSkillsPrompt(activeSkills);
      const rawReply = await callAI({
        providerId: state.providerId,
        apiKey: activeApiKey,
        customConfig: state.customConfig,
        modelOverride: activeModel,
        onModelResolved: (m, list) => applyResolvedModels(state.providerId, m, list),
        effort: state.reasoningEffort,
        systemPrompt: `${buildTutorSystemPrompt(
          state.profile,
          state.tutorMode,
          state.reasoningEffort,
          lang
        )}${skillsPrompt}${
          state.feynmanMode
            ? '\n\n[MODE FEYNMAN / AJARI BALIK AKTIF]: Berperanlah sebagai murid yang antusias dan kritis. Minta pengguna menjelaskan konsep dengan bahasa mereka sendiri, ajukan 1-2 pertanyaan klarifikasi ringan bila ada bagian yang masih kabur, lalu berikan umpan balik singkat bagian mana yang sudah sangat jelas dan bagian mana yang perlu diperkuat.'
            : ''
        }`,
        messages: apiMessages,
      });
      if (activeReqIdRef.current !== reqId) return;

      const { text: replyAfterOffTopic, isOffTopic } = extractOffTopic(rawReply, text, convTopic);
      const { text: replyAfterTopicTag, topic: detectedTopic } = extractTopicTag(
        replyAfterOffTopic,
        text,
        state.profile.topics,
        convTopic
      );
      const effectiveTopic = !isOffTopic ? (detectedTopic || convTopic) : convTopic;
      const { body: bodyNoQuiz, quiz: inlineQuiz } = extractInlineQuiz(replyAfterTopicTag, effectiveTopic || 'Latihan');
      const { body, nextStep } = extractNextStep(bodyNoQuiz);

      let offTopicReminder = '';
      if (isOffTopic) {
        const pool = getOffTopicReminders(lang);
        let idx = Math.floor(Math.random() * pool.length);
        if (pool.length > 1 && idx === lastReminderIdxRef.current) {
          idx = (idx + 1) % pool.length;
        }
        lastReminderIdxRef.current = idx;
        offTopicReminder = pool[idx];
      }

      const aiMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: body || bodyNoQuiz || replyAfterOffTopic,
        nextStep: isOffTopic ? '' : nextStep,
        isOffTopic,
        offTopicReminder,
        quiz: inlineQuiz || null,
        modelLabel: `${activeModel} · ${state.reasoningEffort}`,
        timestamp: Date.now(),
      };

      const today = todayISO();
      // Progress & active study time ONLY count on genuine on-topic study turns (never casual chat/curhat)
      const isPlanningTurn = nextHistory.length <= 2;
      const nowMs = Date.now();
      const elapsedMin = Math.max(1, Math.min(3, Math.round((nowMs - (lastStudyTouchRef.current || nowMs)) / 60_000) || 1));
      lastStudyTouchRef.current = nowMs;

      const pctGain = isOffTopic || isPlanningTurn ? 0 : 1;
      const minGain = isOffTopic ? 0 : elapsedMin;
      const cliKindUsed = activeProvider?.type === 'cli' ? activeProvider.cliKind : null;

      updateState((prev) => {
        let topics = prev.progress.topics || [];
        if (!isOffTopic && effectiveTopic) {
          topics = ensureTopicInProgress(topics, effectiveTopic).map((tItem) =>
            tItem.name.toLowerCase() === effectiveTopic.toLowerCase()
              ? {
                  ...tItem,
                  percent: Math.min(100, tItem.percent + pctGain),
                  minutes: tItem.minutes + minGain,
                }
              : tItem
          );
        }
        const days = !isOffTopic
          ? (prev.progress.activeDays.includes(today)
              ? prev.progress.activeDays
              : [...prev.progress.activeDays.slice(-29), today])
          : prev.progress.activeDays;

        const nextCliUsage = cliKindUsed
          ? {
              ...(prev.cliUsageCounts || {}),
              [cliKindUsed]: (prev.cliUsageCounts?.[cliKindUsed] || 0) + 1,
            }
          : prev.cliUsageCounts;
        const nextCliConnected = cliKindUsed
          ? { ...(prev.cliConnectedMap || {}), [cliKindUsed]: true }
          : prev.cliConnectedMap;

        return {
          ...prev,
          cliUsageCounts: nextCliUsage,
          cliConnectedMap: nextCliConnected,
          conversations: prev.conversations.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  topic: effectiveTopic || c.topic,
                  messages: [...nextHistory, aiMsg],
                  updatedAt: Date.now(),
                }
              : c
          ),
          progress: {
            ...prev.progress,
            studyMinutes: prev.progress.studyMinutes + minGain,
            activeDays: days,
            topics,
          },
        };
      });
      if (!isOffTopic && effectiveTopic) {
        setSelectedTopicName((cur) => cur || effectiveTopic);
      }
    } catch (err) {
      if (activeReqIdRef.current !== reqId) return;
      setChatError(formatRuntimeAiError(err));
    } finally {
      if (activeReqIdRef.current === reqId) {
        setIsSending(false);
      }
    }
  }

  function handleQuizComplete({ topic, correct, total, answers = [], convId, msgId }) {
    const today = todayISO();
    const scoreRatio = total ? correct / total : 0;
    // Realistic 14-day mastery gain: +2% to +5% per completed quiz
    const gain = Math.max(2, Math.min(5, Math.round(scoreRatio * 5)));
    const quizElapsedMin = quizStartTimeRef.current
      ? Math.max(1, Math.min(10, Math.round((Date.now() - quizStartTimeRef.current) / 60_000) || 1))
      : 2;
    quizStartTimeRef.current = null;
    const lockedResult = {
      score: correct,
      total,
      answers,
      finished: true,
      completedAt: Date.now(),
    };

    updateState((prev) => {
      const nextCorrect = prev.progress.quizCorrect + correct;
      const nextTotal = prev.progress.quizTotal + total;
      const ensured = ensureTopicInProgress(prev.progress.topics, topic);
      const topics = ensured.map((tItem) => {
        if (tItem.name.toLowerCase() === (topic || '').toLowerCase()) {
          const prevCount = tItem.quizCount || 0;
          const newAcc = Math.round(
            (tItem.quizAccuracy * prevCount + scoreRatio * 100) / (prevCount + 1)
          );
          return {
            ...tItem,
            percent: Math.min(100, tItem.percent + gain),
            minutes: tItem.minutes + quizElapsedMin,
            quizAccuracy: newAcc,
            quizCount: prevCount + 1,
          };
        }
        return tItem;
      });
      const days = prev.progress.activeDays.includes(today)
        ? prev.progress.activeDays
        : [...prev.progress.activeDays.slice(-29), today];

      const nextConversations = convId
        ? prev.conversations.map((c) => {
            if (c.id !== convId) return c;
            if (msgId) {
              return {
                ...c,
                messages: (c.messages || []).map((m) =>
                  m.id === msgId ? { ...m, quizResult: lockedResult } : m
                ),
              };
            }
            return { ...c, quizResult: lockedResult };
          })
        : prev.conversations;

      return {
        ...prev,
        conversations: nextConversations,
        progress: {
          ...prev.progress,
          studyMinutes: prev.progress.studyMinutes + quizElapsedMin,
          activeDays: days,
          quizCorrect: nextCorrect,
          quizTotal: nextTotal,
          topics,
        },
      };
    });
  }

  function handleSaveMaterial(msg) {
    const alreadySaved = state.savedMaterials.some((s) => s.id === msg.id);
    if (alreadySaved) {
      updateState((prev) => ({
        ...prev,
        savedMaterials: prev.savedMaterials.filter((s) => s.id !== msg.id),
      }));
      showToast(lang === 'en' ? 'Removed from saved' : lang === 'ja' ? '保存を解除しました' : 'Batal disimpan');
      return;
    }
    setSavedAnimId(msg.id);
    setTimeout(() => setSavedAnimId(null), 900);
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
    showToast(t(lang, 'saved'));
  }

  function handleCopyMessage(msg) {
    navigator.clipboard?.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1300);
    showToast(t(lang, 'copied'));
  }

  function handleRateAiMessage(msgId, rating) {
    if (!activeConv) return;
    let nextVal = rating;
    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) => {
        if (c.id !== activeConv.id) return c;
        return {
          ...c,
          messages: (c.messages || []).map((m) => {
            if (m.id !== msgId) return m;
            nextVal = m.rating === rating ? null : rating;
            return { ...m, rating: nextVal };
          }),
        };
      }),
    }));
    if (nextVal === 'up') showToast(t(lang, 'ratedUpToast'));
    else if (nextVal === 'down') showToast(t(lang, 'ratedDownToast'));
  }

  function handleDeleteAiMessage(msgId) {
    if (!activeConv) return;
    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === activeConv.id
          ? { ...c, messages: (c.messages || []).filter((m) => m.id !== msgId), updatedAt: Date.now() }
          : c
      ),
    }));
    showToast(t(lang, 'deletedMsgToast'));
  }

  // v0.6.7.3 — hapus pesan milik sendiri (beserta balasan AI yang menyertainya)
  function handleDeleteUserMessage(msgId) {
    if (!activeConv || isSending) return;
    const msgs = activeConv.messages || [];
    const idx = msgs.findIndex((m) => m.id === msgId);
    if (idx < 0) return;
    const kept = msgs.filter((m, i) => i !== idx && !(i === idx + 1 && m.role === 'assistant'));
    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === activeConv.id ? { ...c, messages: kept, updatedAt: Date.now() } : c
      ),
    }));
    showToast(t(lang, 'deletedMsgToast'));
  }

  // v0.6.7.3 — kirim ulang pesan milik sendiri (buang balasan lama, minta jawaban baru)
  async function handleRetryUserMessage(msgId) {
    if (isSending || !activeConv) return;
    const msgs = activeConv.messages || [];
    const idx = msgs.findIndex((m) => m.id === msgId);
    if (idx < 0) return;
    const target = msgs[idx];
    const historyBefore = msgs.slice(0, idx);
    const convId = activeConv.id;
    const convTopic = activeConv.topic || state.profile.topics[0] || '';
    const resentMsg = { ...target, id: `u-${Date.now()}` };
    pendingFlyIdRef.current = resentMsg.id;
    updateState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? { ...c, messages: [...historyBefore, resentMsg], updatedAt: Date.now() }
          : c
      ),
    }));
    await executeAiTurn(convId, convTopic, [...historyBefore, resentMsg], target.content);
  }

  // Hydrate persistent high-res avatar & 4K custom background from IndexedDB on startup
  useEffect(() => {
    let alive = true;
    (async () => {
      const [savedAvatar, savedBg] = await Promise.all([
        loadMediaAsset('avatar'),
        loadMediaAsset('custom_bg'),
      ]);
      if (!alive) return;
      updateState((prev) => {
        const needAvatar =
          savedAvatar &&
          (!prev.account?.avatarDataUrl || prev.account.avatarDataUrl === 'idb://avatar');
        const needBg =
          savedBg &&
          (!prev.settings?.customBgDataUrl || prev.settings.customBgDataUrl === 'idb://custom_bg');
        if (!needAvatar && !needBg) return prev;
        return {
          ...prev,
          account: needAvatar ? { ...prev.account, avatarDataUrl: savedAvatar } : prev.account,
          settings: needBg ? { ...prev.settings, customBgDataUrl: savedBg } : prev.settings,
        };
      });
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Immediate automatic update check on launch (with 1 fast retry if network wasn't ready yet)
  useEffect(() => {
    let active = true;
    let retryTimer = null;
    async function runCheck(allowRetry) {
      try {
        const res = await checkForUpdate();
        if (active && res?.hasUpdate) {
          setUpdateInfo(res);
          setUpdateDismissed(false);
          return;
        }
      } catch {
        // Retry once quickly if startup network isn't ready
      }
      if (active && allowRetry) {
        retryTimer = setTimeout(() => runCheck(false), 3000);
      }
    }
    runCheck(true);
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  async function handleManualCheckUpdate() {
    if (updateChecking) return;
    setUpdateChecking(true);
    setUpdateStatusMsg('');
    try {
      const res = await checkForUpdate();
      if (res?.hasUpdate) {
        setUpdateInfo(res);
        setUpdateDismissed(false);
        setUpdateStatusMsg(`${t(lang, 'newVersionAvail')} · v${res.latestVersion}`);
        showToast(`${t(lang, 'newVersionAvail')} v${res.latestVersion}`);
      } else {
        setUpdateStatusMsg(`${t(lang, 'upToDateMsg')} (v${APP_VERSION})`);
        showToast(`${t(lang, 'upToDateMsg')} (v${APP_VERSION})`);
      }
    } catch (err) {
      const errText = typeof err === 'string' ? err : err?.message || 'Gagal memeriksa pembaruan';
      setUpdateStatusMsg(errText);
      showToast(errText);
    } finally {
      setUpdateChecking(false);
    }
  }

  async function handleInstallUpdate() {
    if (!updateInfo || updateInstalling) return;
    setUpdateInstalling(true);
    setUpdateProgress(4);
    setUpdatePhase('downloading');
    let totalBytes = 0;
    let downloadedBytes = 0;
    try {
      const res = await downloadAndInstallUpdate(updateInfo, (ev) => {
        if (!ev) return;
        if (ev.event === 'Started') {
          totalBytes = Number(ev.data?.contentLength || 0);
          downloadedBytes = 0;
          setUpdateProgress(8);
          setUpdatePhase('downloading');
        } else if (ev.event === 'Progress') {
          downloadedBytes += Number(ev.data?.chunkLength || 0);
          if (totalBytes > 0) {
            const pct = Math.min(96, Math.max(10, Math.round((downloadedBytes / totalBytes) * 95)));
            setUpdateProgress(pct);
          } else {
            setUpdateProgress((p) => Math.min(92, p + 4));
          }
        } else if (ev.event === 'Finished') {
          setUpdateProgress(100);
          setUpdatePhase('installing');
        }
      });
      if (res?.openedBrowser) {
        showToast('Membuka halaman unduhan rilis GitHub...');
      } else if (!res?.seamlessInstalled) {
        showToast(
          mac
            ? 'Paket DMG pembaruan sudah dibuka — seret NORTH ke Applications.'
            : 'Installer pembaruan dijalankan...'
        );
      }
    } catch (err) {
      showToast(err?.message || 'Gagal mengunduh pembaruan');
    } finally {
      setUpdateInstalling(false);
      setUpdateProgress(0);
      setUpdatePhase('');
    }
  }

  function renderUpdateBanner() {
    if (!updateInfo?.hasUpdate || updateDismissed) return null;
    return (
      <div className="update-toast-card" role="status" aria-live="polite">
        <div className="update-toast-head">
          <div className="update-toast-title-row">
            <span className="update-toast-dot" />
            <strong>{t(lang, 'newVersionAvail')} · v{updateInfo.latestVersion}</strong>
          </div>
          <button
            type="button"
            className="update-toast-close"
            onClick={() => setUpdateDismissed(true)}
            aria-label="Tutup notifikasi pembaruan"
          >
            <X size={14} />
          </button>
        </div>
        <p className="update-toast-desc">
          {t(lang, 'updateBannerDesc')}
        </p>
        {updateInstalling && (
          <div className="update-progress-wrap">
            <div className="update-progress-track">
              <div className="update-progress-fill" style={{ width: `${Math.max(6, updateProgress)}%` }} />
            </div>
            <span className="update-progress-label">
              {updatePhase === 'installing'
                ? 'Memasang & memulai ulang...'
                : `Mengunduh pembaruan... ${updateProgress}%`}
            </span>
          </div>
        )}
        <div className="update-toast-actions">
          <button
            type="button"
            className="update-primary-btn"
            disabled={updateInstalling}
            onClick={handleInstallUpdate}
          >
            <Download size={14} />
            <span>
              {updateInstalling
                ? updatePhase === 'installing'
                  ? 'Memasang...'
                  : `${updateProgress}%`
                : t(lang, 'updateNowBtn')}
            </span>
          </button>
          <button
            type="button"
            className="update-later-btn"
            disabled={updateInstalling}
            onClick={() => setUpdateDismissed(true)}
          >
            {t(lang, 'laterBtn')}
          </button>
        </div>
      </div>
    );
  }

  
  // Extracts the dominant clean chromatic Hue (0-360) from a wallpaper so Liquid Glass
  // adapts cleanly (e.g., Sakura -> crisp luminous pink glass, Sky -> clean blue glass) without turning muddy!
  function extractCleanWallpaperHue(img) {
    try {
      const sample = document.createElement('canvas');
      sample.width = 48;
      sample.height = 48;
      const sctx = sample.getContext('2d');
      sctx.drawImage(img, 0, 0, 48, 48);
      const data = sctx.getImageData(0, 0, 48, 48).data;
      // 36 hue buckets (10 degrees each), weighted by saturation^2 * vibrance
      const buckets = new Float64Array(36);
      const hueSums = new Float64Array(36);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const d = max - min;
        const l = (max + min) / 2;
        if (d < 0.08 || l < 0.14 || l > 0.94) continue;
        const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (s < 0.18) continue;
        let h = 0;
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        else if (max === g) h = ((b - r) / d + 2) * 60;
        else h = ((r - g) / d + 4) * 60;
        const weight = s * s * (1 - Math.abs(l - 0.58));
        const idx = Math.floor(h / 10) % 36;
        buckets[idx] += weight;
        hueSums[idx] += h * weight;
      }
      let bestIdx = -1;
      let bestVal = 0;
      for (let i = 0; i < 36; i += 1) {
        if (buckets[i] > bestVal) {
          bestVal = buckets[i];
          bestIdx = i;
        }
      }
      if (bestIdx === -1 || bestVal <= 0) return '';
      return String(Math.round(hueSums[bestIdx] / bestVal) % 360);
    } catch {
      return '';
    }
  }

  function handleBgFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const wallpaperHue = extractCleanWallpaperHue(img);
        // Preserve native 4K sharpness (no blurry 1600px downscale!)
        let finalUrl = rawDataUrl;
        if (file.size > 15 * 1024 * 1024 || img.width > 3840) {
          const maxW = 3840;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          finalUrl = canvas.toDataURL('image/jpeg', 0.94);
        }
        saveMediaAsset('custom_bg', finalUrl);
        updateState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            customBgDataUrl: finalUrl,
            customBgHue: wallpaperHue,
          },
        }));
        showToast?.(t(lang, 'customBgActive'));
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }

  function handleAvatarFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setAcctPhotoDraft(dataUrl);
        if (!editingAccount) {
          saveMediaAsset('avatar', dataUrl).catch(() => {});
          updateState((prev) => ({ ...prev, account: { ...prev.account, avatarDataUrl: dataUrl } }));
          showToast?.(t(lang, 'saved'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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
     SCREEN 1: LAYERED CINEMATIC WELCOME (ONLY ON FIRST LAUNCH)
     ======================================================================== */
  if (state.screen === 'welcome') {
    return (
      <div className="welcome-scene welcome-scene-clean">
        {/* Layer 1: Native 8K (7680x4320) sky & clouds background — byte-for-byte untouched */}
        <img
          src="/north_background_only_8k.png"
          alt=""
          className="welcome-hero-bg-8k"
          decoding="sync"
          draggable="false"
        />

        {/* Layer 2: Native 8K (7680x4320) transparent WELCOME TO THE / NORTH typography — behind foreground clouds */}
        <img
          src="/north_typography_8k.png"
          alt="Welcome to the NORTH"
          className="welcome-hero-typo-8k"
          decoding="sync"
          draggable="false"
        />

        {/* Layer 3: Native 8K (7680x4320) foreground clouds occlusion layer — keeps NORTH cleanly behind the clouds */}
        <img
          src="/north_clouds_front_8k.png"
          alt=""
          className="welcome-hero-clouds-8k"
          decoding="sync"
          draggable="false"
        />

        {/* Single crisp frosted-glass Mulai button */}
        <div className="welcome-cta-stack welcome-cta-clean">
          <button
            type="button"
            className={`welcome-start-btn ${
              welcomeBtnPhase === 'launching' ? 'is-launching' : ''
            }`}
            onClick={handleWelcomeStart}
            aria-label={t(lang, 'start')}
          >
            <span className="welcome-btn-sheen" aria-hidden="true" />
            <span className="welcome-btn-label">{t(lang, 'start')}</span>
            <ArrowRight size={16} strokeWidth={2.3} className="welcome-btn-arrow" />
          </button>
        </div>
        {/* Bottom-Right Liquid Glass Language Picker */}
        <div className="welcome-lang-dock">
          {welcomeLangOpen && (
            <div className="welcome-lang-popover anim-panel-playful">
              {LANGUAGES.map((lItem) => {
                const active = getLangCode(lang) === lItem.code;
                return (
                  <button
                    key={lItem.code}
                    type="button"
                    className={`welcome-lang-opt ${active ? 'active' : ''}`}
                    onClick={() => {
                      updateState((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, language: lItem.code, uiLanguage: lItem.code },
                        profile: { ...prev.profile, language: lItem.label },
                      }));
                      setWelcomeLangOpen(false);
                    }}
                  >
                    <span>{lItem.label}</span>
                    {active && <Check size={14} />}
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            className="welcome-lang-pill"
            onClick={() => setWelcomeLangOpen((v) => !v)}
            aria-label={t(lang, 'selectLanguage')}
          >
            <Globe size={15} />
            <span>
              {(LANGUAGES.find((l) => l.code === getLangCode(lang)) || LANGUAGES[0]).label.replace(/^Bahasa\s+/i, '')}
            </span>
            <ChevronDown size={14} className={welcomeLangOpen ? 'rot-180' : ''} />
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
        <div className="provider-card anim-card-scale-in">
          <h1 className="provider-title">{t(lang, 'providerTitle')}</h1>
          <p className="provider-subtitle">{t(lang, 'providerSub')}</p>

          <div className="provider-pills-grid">
            {PROVIDER_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="provider-pill-row">
                {row.map((pid, cIdx) => {
                  const p = getProvider(pid);
                  const active = state.providerId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      style={{ animationDelay: `${(rIdx * 3 + cIdx) * 28}ms` }}
                      className={`provider-pill ${active ? 'active' : ''}`}
                      onClick={() => { setConnStatus(null); updateState({ providerId: pid }); }}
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
            {activeProvider.type === 'cli' && (
              <div className="provider-cli-box">
                <div className="provider-cli-head">
                  <span className="provider-cli-badge">
                    {activeProvider.planLabel || activeProvider.name}
                  </span>
                  <span className={`provider-cli-dot ${cliStatus?.loggedIn ? 'ok' : ''}`}>
                    {cliBusy
                      ? 'Memeriksa...'
                      : cliStatus?.loggedIn
                        ? 'Terhubung'
                        : cliStatus?.installed
                          ? 'Belum Login'
                          : 'CLI Belum Terinstal'}
                  </span>
                </div>
                <p className="provider-cli-desc">
                  {cliStatus?.message ||
                    'Login resmi via browser tanpa API key dan tanpa jendela terminal.'}
                </p>
                <div className="provider-cli-actions">
                  {cliStatus?.installed ? (
                    <button
                      type="button"
                      className="provider-cli-btn primary"
                      disabled={cliBusy}
                      onClick={() => handleCliLogin(activeProvider.cliKind)}
                    >
                      {cliBusy
                        ? 'Membuka browser...'
                        : cliStatus?.loggedIn
                          ? 'Login Ulang Akun'
                          : 'Hubungkan Akun (Browser)'}
                    </button>
                  ) : (
                    <a
                      href={activeProvider.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="provider-cli-btn primary"
                    >
                      Unduh CLI Resmi ↗
                    </a>
                  )}
                  <button
                    type="button"
                    className="provider-cli-btn"
                    disabled={cliBusy}
                    onClick={() => refreshCliStatus(activeProvider.cliKind)}
                  >
                    Cek Ulang
                  </button>
                  {cliStatus?.installed && (
                    <button
                      type="button"
                      className="provider-cli-btn"
                      onClick={() => setSetupCodeOpen((v) => !v)}
                    >
                      {t(lang, 'pasteWebCodeBtn')}
                    </button>
                  )}
                </div>
                {cliStatus?.installed &&
                  (setupCodeOpen ||
                    cliBusy ||
                    (activeProvider.cliKind === 'antigravity' && !cliStatus?.loggedIn)) && (
                    <div className="ph-code-paste-box" style={{ marginTop: 10 }}>
                      <div className="ph-code-row">
                        <input
                          type="text"
                          className="ph-code-input"
                          placeholder={t(lang, 'pasteWebCodePlaceholder')}
                          value={setupCodeDraft}
                          onChange={(e) => setSetupCodeDraft(e.target.value)}
                          onKeyDown={(e) =>
                            e.key === 'Enter' && handleSetupSubmitCode(activeProvider.cliKind)
                          }
                        />
                        <button
                          type="button"
                          className="provider-cli-btn primary"
                          disabled={!setupCodeDraft.trim() || setupCodeBusy}
                          onClick={() => handleSetupSubmitCode(activeProvider.cliKind)}
                        >
                          {t(lang, 'sendCodeBtn')}
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            )}
            {activeProvider.type !== 'cli' && (
              <input
                type="password"
                className="provider-pill-input"
                placeholder={
                  activeProvider.needsKey
                    ? `${t(lang, 'pasteApiKey')} ${activeProvider.name}...`
                    : t(lang, 'optionalLocal')
                }
                value={activeApiKey}
                onChange={(e) =>
                  updateState((prev) => ({
                    ...prev,
                    apiKeys: { ...prev.apiKeys, [prev.providerId]: e.target.value },
                  }))
                }
              />
            )}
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
                  placeholder="Model (kosongkan untuk deteksi otomatis)"
                  value={state.customConfig.model}
                  onChange={(e) =>
                    updateState((prev) => ({
                      ...prev,
                      customConfig: { ...prev.customConfig, model: e.target.value },
                      selectedModels: { ...prev.selectedModels, [prev.providerId]: e.target.value },
                    }))
                  }
                />
              </>
            )}
            {detectedForProvider.length > 0 && (
              <select
                className="provider-pill-input provider-model-select"
                value={activeModel || detectedForProvider[0]}
                onChange={(e) => applyResolvedModels(state.providerId, e.target.value, detectedForProvider)}
              >
                {detectedForProvider.map((mName) => (
                  <option key={mName} value={mName}>
                    {mName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {connStatus && (
            <div className={`provider-conn-status ${connStatus.ok ? 'ok' : 'err'}`}>
              {connStatus.msg}
            </div>
          )}

          {(() => {
            const isProviderReady =
              activeProvider.type === 'cli'
                ? Boolean(cliStatus?.loggedIn || state.cliConnectedMap?.[activeProvider.cliKind])
                : activeProvider.needsKey
                  ? Boolean(activeApiKey.trim())
                  : Boolean((state.customConfig?.baseUrl || activeProvider.baseUrl || '').trim());
            return (
              <>
                <div className="provider-action-row">
                  <button
                    type="button"
                    className="provider-test-btn"
                    disabled={connTesting}
                    onClick={handleTestConnection}
                  >
                    {connTesting ? t(lang, 'testingConn') : t(lang, 'testConnBtn')}
                  </button>
                  <button
                    type="button"
                    className="provider-continue-btn"
                    disabled={connTesting || !isProviderReady}
                    onClick={handleContinueProvider}
                  >
                    {t(lang, 'continueBtn')}
                  </button>
                </div>
                {!isProviderReady && (
                  <p className="provider-req-hint">{t(lang, 'providerRequiredHint')}</p>
                )}
              </>
            );
          })()}
        </div>
      </div>
    );
  }

  /* ========================================================================
     SCREEN 3: ONBOARDING (kuis.jpeg)
     ======================================================================== */
  if (state.screen === 'onboarding') {
    const onbSteps = getOnboardingSteps(lang);
    const safeStepIdx = Math.min(onbStep, onbSteps.length - 1);
    const step = onbSteps[safeStepIdx];
    const pct = Math.round(((safeStepIdx + 1) / onbSteps.length) * 100);
    const currentVal = state.profile[step.key];
    const hasAnswer = step.multi
      ? Array.isArray(currentVal) && currentVal.length > 0
      : Boolean(currentVal && String(currentVal).trim());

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
        <div key={onbStep} className="onboarding-card anim-card-scale-in">
          <div className="onb-meta-row">
            <span>
              Onboarding · {safeStepIdx + 1} {t(lang, 'ofText')} {onbSteps.length}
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
                placeholder={t(lang, 'customPlaceholderTopic')}
                value={customTopicInput}
                onChange={(e) => setCustomTopicInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustomTopic()}
              />
              <button type="button" className="btn-white-outline" onClick={addCustomTopic}>
                {t(lang, 'addBtn')}
              </button>
            </div>
          )}

          <div className="onb-footer">
            <button
              type="button"
              className="btn-white-outline"
              onClick={() => {
                if (onbStep === 0) {
                  if (onboardingOrigin === 'profile') {
                    setOnboardingOrigin('setup');
                    updateState({ screen: 'app', activeTab: 'account' });
                  } else {
                    updateState({ screen: 'provider' });
                  }
                } else {
                  setOnbStep((s) => s - 1);
                }
              }}
            >
              {t(lang, 'backBtn')}
            </button>
            <button
              type="button"
              className="btn-dark-solid"
              disabled={!hasAnswer}
              onClick={() => {
                if (!hasAnswer) return;
                if (safeStepIdx + 1 < onbSteps.length) {
                  setOnbStep((s) => s + 1);
                } else {
                  handleFinishOnboardingAndAnalyze();
                }
              }}
            >
              {safeStepIdx + 1 < onbSteps.length
                ? t(lang, 'continueBtn')
                : t(lang, 'startLearning')}
            </button>
          </div>
          {!hasAnswer && (
            <p className="provider-req-hint" style={{ marginTop: 8 }}>{t(lang, 'onbRequiredHint')}</p>
          )}
        </div>
      </div>
    );
  }

  /* ========================================================================
     SCREEN 4: PENGATURAN (10 BAHASA, DARK MODE, PINTASAN, GITHUB)
     ======================================================================== */
  if (state.screen === 'settings') {
    const s = state.settings;
    const setSetting = (key, val, ev) => {
      const apply = () =>
        updateState((prev) => ({ ...prev, settings: { ...prev.settings, [key]: val } }));

      // v0.6.6.1 — Theme orb reveal (View Transitions API, fallback = instant switch)
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (key === 'theme' && ev && !reduceMotion && typeof document.startViewTransition === 'function') {
        const dark =
          val === 'Gelap' ||
          (val === 'Sistem' && window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        const x = ev.clientX || window.innerWidth / 2;
        const y = ev.clientY || 0;
        const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
        const transition = document.startViewTransition(() => {
          flushSync(apply);
        });
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
              },
              {
                duration: 480,
                easing: 'cubic-bezier(0.22, 0.85, 0.3, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {});
        return;
      }
      apply();
    };

    return (
      <div
        className="bg-settings-screen"
        style={customBgRenderUrl ? { backgroundImage: `url("${customBgRenderUrl}")` } : undefined}
      >
        <button
          type="button"
          className="settings-back-btn"
          onClick={() => updateState({ screen: 'app' })}
        >
          <ArrowLeft size={15} />
          <span>{t(lang, 'backToChat')}</span>
        </button>

        <div className="settings-modal anim-card-scale-in">
          <div className="settings-left">
            <h2 className="settings-left-title">{t(lang, 'settings')}</h2>
            {[
              { id: 'umum', label: t(lang, 'general'), icon: Settings },
              { id: 'provider', label: t(lang, 'providerTitle'), icon: Cpu },
              { id: 'tampilan', label: t(lang, 'appearance'), icon: Palette },
              { id: 'data', label: t(lang, 'localData'), icon: Database },
              { id: 'pintasan', label: t(lang, 'shortcuts'), icon: Keyboard },
              { id: 'tentang', label: t(lang, 'aboutNorth'), icon: Info },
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
            <div className="settings-scroll-body">
            {settingsTab === 'umum' && (
              <>
                <h3 className="settings-panel-title">{t(lang, 'general')}</h3>
                <p className="settings-panel-sub">{t(lang, 'generalSub')}</p>

                <div className="settings-row">
                  <span>{t(lang, 'interfaceLang')}</span>
                  <div className="dropdown-wrap">
                    <button
                      type="button"
                      className="lang-select-btn"
                      onClick={() => setLangMenuOpen((o) => !o)}
                    >
                      <span>{LANGUAGES.find((l) => l.code === lang)?.label || 'Bahasa Indonesia'}</span>
                      <ChevronDown size={14} />
                    </button>
                    {langMenuOpen && (
                      <div className="dropdown-menu lang-dropdown-menu">
                        {LANGUAGES.map((l) => (
                          <button
                            key={l.code}
                            type="button"
                            className={`dropdown-item ${lang === l.code ? 'active' : ''}`}
                            onClick={() => {
                              setSetting('language', l.code);
                              setLangMenuOpen(false);
                            }}
                          >
                            <span>{l.label}</span>
                            {lang === l.code && <Check size={14} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="settings-row">
                  <span>{t(lang, 'themeLabel')}</span>
                  <div className="segmented-ctrl">
                    {[
                      { val: 'Terang', label: t(lang, 'themeLight') },
                      { val: 'Gelap', label: t(lang, 'themeDark') },
                      { val: 'Sistem', label: t(lang, 'themeSystem') },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        className={`seg-btn ${s.theme === opt.val ? 'active' : ''}`}
                        onClick={(e) => setSetting('theme', opt.val, e)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-row">
                  <span>{t(lang, 'backgroundLabel')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="settings-pill-badge">{t(lang, 'skyClouds')}</span>
                    <button
                      type="button"
                      className="pill-btn-sm"
                      onClick={() => setSettingsTab('tampilan')}
                    >
                      {t(lang, 'changeBtn')}
                    </button>
                  </div>
                </div>

                <div className="settings-row">
                  <span>{t(lang, 'resumeLast')}</span>
                  <button
                    type="button"
                    className={`toggle-switch ${s.resumeLastChat ? 'on' : ''}`}
                    onClick={() => setSetting('resumeLastChat', !s.resumeLastChat)}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <span>{t(lang, 'autoSave')}</span>
                  <button
                    type="button"
                    className={`toggle-switch ${s.autoSaveLocal ? 'on' : ''}`}
                    onClick={() => setSetting('autoSaveLocal', !s.autoSaveLocal)}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>

                <div className="settings-row">
                  <span>{t(lang, 'quizSound')}</span>
                  <button
                    type="button"
                    className={`toggle-switch ${s.quizSound ? 'on' : ''}`}
                    onClick={() => setSetting('quizSound', !s.quizSound)}
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>
              </>
            )}

            {settingsTab === 'provider' && (
              <div className="settings-providers-embed">
                <ProvidersHub
                  lang={lang}
                  state={state}
                  activeProvider={activeProvider}
                  activeModel={activeModel}
                  updateState={updateState}
                  applyResolvedModels={applyResolvedModels}
                  showToast={showToast}
                />
              </div>
            )}

            {settingsTab === 'tampilan' && (
              <>
                <h3 className="settings-panel-title">{t(lang, 'appearance')}</h3>
                <p className="settings-panel-sub">{t(lang, 'appearanceSub')}</p>
                <div className="settings-row">
                  <span>{t(lang, 'themeLabel')}</span>
                  <div className="segmented-ctrl">
                    {[
                      { val: 'Terang', label: t(lang, 'themeLight') },
                      { val: 'Gelap', label: t(lang, 'themeDark') },
                      { val: 'Sistem', label: t(lang, 'themeSystem') },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        className={`seg-btn ${s.theme === opt.val ? 'active' : ''}`}
                        onClick={() => setSetting('theme', opt.val)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="settings-bg-showcase">
                  <div className="settings-bg-showcase-head">
                    <div>
                      <div className="settings-bg-title">{t(lang, 'backgroundLabel')}</div>
                      <div className="settings-bg-caption">
                        {s.customBgDataUrl ? t(lang, 'customBgActive') : t(lang, 'skyClouds')} · Mendukung 4K dengan Liquid Glass transparan alami
                      </div>
                    </div>
                  </div>
                  <div
                    className="settings-bg-preview-banner"
                    style={{
                      backgroundImage: customBgRenderUrl
                        ? `url("${customBgRenderUrl}")`
                        : "url('/bg-app.jpg')",
                    }}
                  >
                    <div className="settings-bg-preview-chip">
                      {s.customBgDataUrl ? 'Latar Kustom 4K' : 'Latar Bawaan NORTH'}
                    </div>
                  </div>
                  <div className="settings-bg-actions">
                    <button
                      type="button"
                      className="settings-glass-btn primary"
                      onClick={() => bgFileInputRef.current?.click()}
                    >
                      <Camera size={14} />
                      <span>{t(lang, 'chooseImageBtn')}</span>
                    </button>
                    {s.customBgDataUrl && (
                      <button
                        type="button"
                        className="settings-glass-btn"
                        onClick={() => {
                          saveMediaAsset('custom_bg', '').catch(() => {});
                          updateState((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, customBgDataUrl: '', customBgHue: '' },
                          }));
                          showToast?.('Latar belakang dikembalikan ke default');
                        }}
                      >
                        {t(lang, 'resetDefaultBg')}
                      </button>
                    )}
                    <input
                      ref={bgFileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleBgFileChange}
                    />
                  </div>
                </div>
              </>
            )}

            {settingsTab === 'data' && (
              <>
                <h3 className="settings-panel-title">{t(lang, 'localData')}</h3>
                <p className="settings-panel-sub">{t(lang, 'storedLocally')}</p>
                <div className="settings-row">
                  <span>{t(lang, 'exportJsonLabel')}</span>
                  <button type="button" className="btn-white-outline" onClick={handleExportData}>
                    {t(lang, 'downloadJsonBtn')}
                  </button>
                </div>
                <div className="settings-row">
                  <span>{t(lang, 'resetDataLabel')}</span>
                  <button
                    type="button"
                    className="btn-white-outline"
                    style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.35)' }}
                    onClick={() => {
                      setState(resetState());
                      showToast(t(lang, 'dataResetToast'));
                    }}
                  >
                    {t(lang, 'resetDataBtn')}
                  </button>
                </div>
              </>
            )}

            {settingsTab === 'pintasan' && (
              <>
                <h3 className="settings-panel-title">{t(lang, 'shortcuts')}</h3>
                <p className="settings-panel-sub">{t(lang, 'shortcutsSub')}</p>
                {[
                  [t(lang, 'scNewChat'), `${modKey} + N`],
                  [t(lang, 'scFocusChat'), `${modKey} + K`],
                  [t(lang, 'scToggleSidebar'), `${modKey} + B`],
                  [t(lang, 'scQuickQuiz'), `${modKey} + Shift + Q`],
                  [t(lang, 'scSettings'), `${modKey} + ,`],
                  [t(lang, 'scSwitchTab'), `${modKey} + 1–4`],
                  [t(lang, 'scClose'), 'Esc'],
                ].map(([label, keys]) => (
                  <div key={label} className="settings-row">
                    <span>{label}</span>
                    <span className="settings-pill-badge">{keys}</span>
                  </div>
                ))}
              </>
            )}

            {settingsTab === 'tentang' && (
              <>
                <h3 className="settings-panel-title">{t(lang, 'aboutNorth')}</h3>
                <p className="settings-panel-sub">{t(lang, 'aboutSub')}</p>
                <div className="settings-row">
                  <span>{t(lang, 'appVersionLabel')}</span>
                  <span className="settings-pill-badge">v{APP_VERSION}</span>
                </div>
                <div className="settings-row">
                  <span>{t(lang, 'storageLabel')}</span>
                  <span className="settings-pill-badge">{t(lang, 'localNoServer')}</span>
                </div>
                <div className="settings-row">
                  <div>
                    <div>{t(lang, 'autoUpdateLabel')}</div>
                    {updateStatusMsg && (
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                        {updateStatusMsg}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn-white-outline"
                    disabled={updateChecking}
                    onClick={handleManualCheckUpdate}
                  >
                    <RefreshCw size={13} className={updateChecking ? 'spin-icon' : ''} />
                    <span>{updateChecking ? t(lang, 'checkingUpdate') : t(lang, 'checkUpdateBtn')}</span>
                  </button>
                </div>
                <div className="settings-row">
                  <span>{t(lang, 'githubRepoLabel')}</span>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="github-link-btn"
                  >
                    <span>Al-Ghifari-ai/NORTH</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              </>
            )}

            </div>
          </div>
        </div>

        {mindMapData && (
        <MindMapModal
          data={mindMapData}
          onClose={() => setMindMapData(null)}
          onAskNode={(nodeLabel) => {
            setMindMapData(null);
            updateState({ activeTab: 'chat' });
            setComposerText(`Jelaskan lebih detail konsep "${nodeLabel}" beserta contoh nyatanya.`);
            setTimeout(() => composerInputRef.current?.focus(), 60);
          }}
        />
      )}

      {spotlightOpen && (
        <div className="spotlight-backdrop" onClick={() => setSpotlightOpen(false)}>
          <div className="spotlight-modal" onClick={(e) => e.stopPropagation()}>
            <form
              className="spotlight-form"
              onSubmit={(e) => {
                e.preventDefault();
                const q = spotlightQuery.trim();
                if (!q) return;
                setSpotlightOpen(false);
                setSpotlightQuery('');
                updateState({ activeTab: 'chat' });
                setComposerText(q);
                setTimeout(() => composerInputRef.current?.focus(), 60);
              }}
            >
              <Search size={16} className="spotlight-ico" />
              <input
                ref={spotlightInputRef}
                type="text"
                className="spotlight-input"
                placeholder="Tanya NORTH cepat, atau pilih aksi di bawah…"
                value={spotlightQuery}
                onChange={(e) => setSpotlightQuery(e.target.value)}
              />
              <span className="spotlight-kbd">Esc</span>
            </form>
            <div className="spotlight-actions">
              <button
                type="button"
                className="spotlight-act-btn"
                onClick={() => { setSpotlightOpen(false); updateState({ activeTab: 'flashcards' }); }}
              >
                <Layers size={14} />
                <span>Buka Flashcards ({dueFlashcardsCount} siap diulas)</span>
              </button>
              <button
                type="button"
                className="spotlight-act-btn"
                onClick={() => { setSpotlightOpen(false); updateState({ activeTab: 'progress' }); }}
              >
                <TrendingUp size={14} />
                <span>Lihat Progres Gunung</span>
              </button>
              <button
                type="button"
                className="spotlight-act-btn"
                onClick={() => {
                  const next = !state.feynmanMode;
                  updateState({ feynmanMode: next, activeTab: 'chat' });
                  setSpotlightOpen(false);
                  showToast?.(next ? 'Mode Ajari Balik (Feynman) aktif!' : 'Mode Tutor normal aktif');
                }}
              >
                <GraduationCap size={14} />
                <span>{state.feynmanMode ? 'Matikan Mode Ajari Balik' : 'Aktifkan Mode Ajari Balik (Feynman)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {renderUpdateBanner()}
      {quizSetupOpen && (
        <div
          className="whatsnew-backdrop"
          onClick={() => setQuizSetupOpen(false)}
        >
          <div
            className="whatsnew-modal quiz-setup-modal anim-panel-playful"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="whatsnew-top">
              <span className="whatsnew-ver-pill">
                <FileEdit size={12} style={{ marginRight: 5 }} />
                {t(lang, 'quizSetupTitle')}
              </span>
              <button
                type="button"
                className="whatsnew-close-btn"
                onClick={() => setQuizSetupOpen(false)}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <p className="whatsnew-sub" style={{ marginBottom: 16 }}>{t(lang, 'quizSetupSub')}</p>

            <div className="quiz-setup-field">
              <label className="quiz-setup-label">{t(lang, 'quizTopicLabel')}</label>
              <input
                type="text"
                className="quiz-setup-input"
                placeholder={t(lang, 'quizTopicPlaceholder')}
                value={quizSetupTopic}
                onChange={(e) => setQuizSetupTopic(e.target.value)}
              />
            </div>

            <div className="quiz-setup-field">
              <label className="quiz-setup-label">{t(lang, 'quizCountLabel')}</label>
              <div className="quiz-setup-pills">
                {[10, 15, 20].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`quiz-setup-pill ${quizSetupCount === n ? 'active' : ''}`}
                    onClick={() => setQuizSetupCount(n)}
                  >
                    {n} {t(lang, 'quizQuestionsUnit')}
                  </button>
                ))}
                <input
                  type="number"
                  min={10}
                  max={30}
                  className="quiz-setup-num"
                  value={quizSetupCount}
                  onChange={(e) => setQuizSetupCount(Math.max(10, Math.min(30, Number(e.target.value) || 10)))}
                  aria-label={t(lang, 'quizCountLabel')}
                />
              </div>
            </div>

            <div className="quiz-setup-field">
              <label className="quiz-setup-label">{t(lang, 'quizDiffLabel')}</label>
              <div className="quiz-setup-pills">
                {[
                  { val: 'Mudah', key: 'quizDiffEasy' },
                  { val: 'Sedang', key: 'quizDiffMed' },
                  { val: 'Sulit', key: 'quizDiffHard' },
                ].map((d) => (
                  <button
                    key={d.val}
                    type="button"
                    className={`quiz-setup-pill ${quizSetupDiff === d.val ? 'active' : ''}`}
                    onClick={() => setQuizSetupDiff(d.val)}
                  >
                    {t(lang, d.key)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="whatsnew-cta-btn"
              style={{ marginTop: 18 }}
              disabled={isMakingQuiz}
              onClick={() => handleStartQuiz(quizSetupTopic, Math.max(10, quizSetupCount), quizSetupDiff)}
            >
              {t(lang, 'quizStartBtn')} ({Math.max(10, quizSetupCount)} {t(lang, 'quizQuestionsUnit')})
            </button>
          </div>
        </div>
      )}

      {!whatsNewDismissed && state.lastSeenVersion !== APP_VERSION && (
        <div
          className="whatsnew-backdrop"
          onClick={() => {
            setWhatsNewDismissed(true);
            updateState({ lastSeenVersion: APP_VERSION });
          }}
        >
          <div
            className="whatsnew-modal anim-panel-playful"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="whatsnew-top">
              <span className="whatsnew-ver-pill">v{APP_VERSION}</span>
              <button
                type="button"
                className="whatsnew-close-btn"
                onClick={() => {
                  setWhatsNewDismissed(true);
                  updateState({ lastSeenVersion: APP_VERSION });
                }}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
            <h2 className="whatsnew-title">{t(lang, 'whatsNewTitle')}</h2>
            <p className="whatsnew-sub">{t(lang, 'whatsNewSub')}</p>
            <ul className="whatsnew-list">
              {whatsNewItems.map((item, idx) => (
                <li key={idx}>
                  <span className="whatsnew-dot" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="whatsnew-cta-btn"
              onClick={() => {
                setWhatsNewDismissed(true);
                updateState({ lastSeenVersion: APP_VERSION });
              }}
            >
              <span>{t(lang, 'whatsNewCta')}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
        {toastMsg && <div className="floating-toast">{toastMsg}</div>}
      </div>
    );
  }

  /* ========================================================================
     SCREEN 5: MAIN APP (CHAT, QUIZ, PROGRES, PROFIL, SAVED)
     ======================================================================== */
  const collapsed = state.sidebarCollapsed;
  const quizAccuracyPct = state.progress.quizTotal
    ? Math.round((state.progress.quizCorrect / state.progress.quizTotal) * 100)
    : 0;
  const streakLast7 = Math.min(7, (state.progress.activeDays || []).length);

  const topbarTitle =
    state.activeTab === 'progress'
      ? t(lang, 'topbarProgress')
      : state.activeTab === 'providers'
        ? `NORTH — ${t(lang, 'providerTitle')}`
      : state.activeTab === 'account' || state.activeTab === 'profile'
        ? t(lang, 'topbarAccount')
        : state.activeTab === 'saved'
          ? t(lang, 'topbarSaved')
          : activeConv?.isQuiz
            ? `NORTH — ${activeConv.title}`
            : t(lang, 'topbarChat');

  const effortLabel =
    state.reasoningEffort === 'low'
      ? t(lang, 'effortLow')
      : state.reasoningEffort === 'high'
        ? t(lang, 'effortHigh')
        : t(lang, 'effortMedium');

  const progressHeading =
    (selectedTopicObj?.percent || 0) >= 85
      ? t(lang, 'nearPeakTitle')
      : (selectedTopicObj?.percent || 0) > 0
        ? t(lang, 'pastBaseCampTitle')
        : t(lang, 'baseCampTitle');

  return (
    <div
      className="app-shell"
      style={customBgRenderUrl ? { backgroundImage: `url("${customBgRenderUrl}")` } : undefined}
    >
      {/* CLEANER SIDEBAR */}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="sidebar-brand-row">
          <div className="brand-left">
            <img src="/logo.png" alt="NORTH" className="brand-logo" />
            {!collapsed && <span className="brand-name">NORTH</span>}
          </div>
          <button
            type="button"
            className="icon-btn-ghost"
            title={`${collapsed ? t(lang, 'expandSidebar') : t(lang, 'collapseSidebar')} (${modKey}+B)`}
            onClick={() => updateState({ sidebarCollapsed: !collapsed })}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        {collapsed ? (
          <button
            type="button"
            className="new-chat-circle"
            title={state.activeTab !== 'chat' && state.conversations.length > 0 ? 'Kembali ke Chat' : `${t(lang, 'newChat')} (${modKey}+N)`}
            onClick={handleSmartNewChat}
          >
            <Plus size={17} />
          </button>
        ) : (
          <button type="button" className="new-chat-btn" onClick={handleSmartNewChat}>
            <Plus size={16} />
            <span>{t(lang, 'newChat')}</span>
          </button>
        )}

        <nav className="sidebar-nav">
          <button
            type="button"
            className={`sidebar-nav-item ${state.activeTab === 'progress' ? 'active' : ''}`}
            title={t(lang, 'progress')}
            onClick={() => updateState({ activeTab: 'progress' })}
          >
            <TrendingUp size={17} />
            {!collapsed && <span>{t(lang, 'progress')}</span>}
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${state.activeTab === 'saved' ? 'active' : ''}`}
            title={t(lang, 'savedMaterials')}
            onClick={() => updateState({ activeTab: 'saved' })}
          >
            <Bookmark size={17} />
            {!collapsed && <span>{t(lang, 'savedMaterials')}</span>}
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${state.activeTab === 'flashcards' ? 'active' : ''}`}
            title="Flashcards"
            onClick={() => updateState({ activeTab: 'flashcards' })}
          >
            <Layers size={17} />
            {!collapsed && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <span>Flashcards</span>
                {dueFlashcardsCount > 0 && <span className="sidebar-due-pill">{dueFlashcardsCount}</span>}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${skillsModalOpen ? 'active' : ''}`}
            title="NORTH Agent Skills"
            onClick={() => setSkillsModalOpen(true)}
          >
            <Wand2 size={17} />
            {!collapsed && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 1 }}>
                <span>Skills</span>
                {enabledSkillsCount > 0 && <span className="sidebar-due-pill">{enabledSkillsCount}</span>}
              </span>
            )}
          </button>
          <FocusTimerWidget onLogMinutes={handleLogFocusMinutes} showToast={showToast} collapsed={collapsed} />

          {collapsed && (
            <button
              type="button"
              className={`sidebar-nav-item ${state.activeTab === 'chat' ? 'active' : ''}`}
              title="Chat"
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
              <span className="sidebar-section-label">{t(lang, 'conversations')}</span>
              <span className="sidebar-count-badge">{filteredConvs.length}</span>
            </div>
            <div className="conv-list">
              {filteredConvs.map((conv, cIdx) => {
                const isAct = state.activeTab === 'chat' && conv.id === activeConv?.id;
                const isEditing = editingConvId === conv.id;
                return (
                  <div
                    key={conv.id}
                    role="button"
                    tabIndex={0}
                    draggable={!isEditing}
                    onDragStart={(e) => {
                      setDragConvId(conv.id);
                      e.dataTransfer.effectAllowed = 'move';
                      try { e.dataTransfer.setData('text/plain', conv.id); } catch {}
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragConvId && dragConvId !== conv.id) {
                        setDragOverConvId(conv.id);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverConvId === conv.id) setDragOverConvId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const srcId = dragConvId || e.dataTransfer.getData('text/plain');
                      setDragConvId(null);
                      setDragOverConvId(null);
                      if (!srcId || srcId === conv.id) return;
                      updateState((prev) => {
                        const list = [...prev.conversations];
                        const fromIdx = list.findIndex((x) => x.id === srcId);
                        const toIdx = list.findIndex((x) => x.id === conv.id);
                        if (fromIdx < 0 || toIdx < 0) return prev;
                        const [moved] = list.splice(fromIdx, 1);
                        list.splice(toIdx, 0, moved);
                        return { ...prev, conversations: list };
                      });
                    }}
                    onDragEnd={() => {
                      setDragConvId(null);
                      setDragOverConvId(null);
                    }}
                    className={`conv-item ${isAct ? 'active' : ''} ${dragConvId === conv.id ? 'is-dragging' : ''} ${dragOverConvId === conv.id ? 'is-drag-over' : ''}`}
                    onClick={() => {
                      if (!isEditing) {
                        updateState({ activeTab: 'chat', activeConversationId: conv.id });
                      }
                    }}
                    onDoubleClick={(e) => startRenameConv(e, conv)}
                    onKeyDown={(e) =>
                      !isEditing &&
                      e.key === 'Enter' &&
                      updateState({ activeTab: 'chat', activeConversationId: conv.id })
                    }
                  >
                    {isEditing ? (
                      <input
                        type="text"
                        className="conv-rename-input"
                        value={editingConvTitle}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setEditingConvTitle(e.target.value)}
                        onBlur={() => commitRenameConv(conv.id)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') commitRenameConv(conv.id);
                          if (e.key === 'Escape') {
                            setEditingConvId(null);
                            setEditingConvTitle('');
                          }
                        }}
                      />
                    ) : (
                      <span className="conv-title">{conv.title}</span>
                    )}
                    {!isEditing && (
                      <div className="conv-item-actions" onClick={(e) => e.stopPropagation()}>

                        <button
                          type="button"
                          className="conv-mini-btn"
                          title={t(lang, 'renameChat')}
                          onClick={(e) => startRenameConv(e, conv)}
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          type="button"
                          className="conv-del-btn"
                          title={t(lang, 'deleteBtn')}
                          onClick={(e) => handleDeleteConv(e, conv.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="sidebar-bottom">
          <div className="sidebar-account">
            <button
              type="button"
              className={`account-info-btn ${state.activeTab === 'account' ? 'active' : ''}`}
              title={t(lang, 'myAccount')}
              onClick={() => {
                setEditingAccount(false);
                updateState({ activeTab: 'account' });
              }}
            >
              {state.account?.avatarDataUrl ? (
                <img
                  src={state.account.avatarDataUrl}
                  alt=""
                  className="account-avatar account-avatar-img"
                />
              ) : (
                <span
                  className="account-avatar"
                  style={{
                    background: state.account?.avatarColor || '#1d4ed8',
                    borderColor: 'rgba(255,255,255,0.45)',
                    color: '#ffffff',
                  }}
                >
                  {(state.account?.displayName || t(lang, 'defaultDisplayName')).slice(0, 1).toUpperCase()}
                </span>
              )}
              {!collapsed && (
                <div style={{ textAlign: 'left', minWidth: 0 }}>
                  <div className="account-name">
                    {state.account?.displayName?.trim() || t(lang, 'myAccount')}
                  </div>
                  <div className="account-sub">{t(lang, 'localMode')}</div>
                </div>
              )}
            </button>
            <button
              type="button"
              className="icon-btn-ghost"
              title={`${t(lang, 'settings')} (${modKey}+,)`}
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

      {/* MAIN CANVAS */}
      <main className="main-canvas">
        <header className="topbar">
          <div className="topbar-title-group">
            <h1 className="topbar-title">{topbarTitle}</h1>
            {state.activeTab === 'chat' && activeConv && (
              <button
                type="button"
                className="topbar-rename-btn"
                title={t(lang, 'renameChat')}
                onClick={(e) => startRenameConv(e, activeConv)}
              >
                <Edit3 size={14} />
              </button>
            )}
          </div>

          <div className="topbar-actions">
            {/* Search Expand micro-interaction pill for filtering chats */}
            {state.activeTab === 'chat' && (
              <div
                className={`search-expand-pill ${searchOpen ? 'open' : ''}`}
                onClick={() => {
                  if (!searchOpen) {
                    setSearchOpen(true);
                    setTimeout(() => searchInputRef.current?.focus(), 60);
                  }
                }}
              >
                <Search size={15} className="search-expand-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="search-expand-input"
                  placeholder={t(lang, 'searchChats')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onBlur={() => {
                    if (!searchQuery.trim()) setSearchOpen(false);
                  }}
                />
              </div>
            )}

            {state.activeTab === 'progress' ? (
              <div className="dropdown-wrap">
                <button
                  type="button"
                  className="pill-frosted-btn"
                  onClick={() => setRangeMenuOpen((o) => !o)}
                >
                  <Calendar size={14} />
                  <span>{t(lang, progressRange)}</span>
                  <ChevronDown size={14} />
                </button>
                {rangeMenuOpen && (
                  <div className="dropdown-menu">
                    {['range7d', 'range30d', 'rangeAll'].map((r) => (
                      <button
                        key={r}
                        type="button"
                        className={`dropdown-item ${progressRange === r ? 'active' : ''}`}
                        onClick={() => {
                          setProgressRange(r);
                          setRangeMenuOpen(false);
                        }}
                      >
                        <span>{t(lang, r)}</span>
                        {progressRange === r && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Model + Reasoning Effort + Tutor Style Dropdown */
              <div className="dropdown-wrap">
                <button
                  type="button"
                  className="pill-frosted-btn"
                  onClick={() => setModeMenuOpen((o) => !o)}
                >
                  <Sparkles size={14} />
                  <span>
                    {activeProvider.name} · {effortLabel}
                  </span>
                  <ChevronDown size={14} />
                </button>
                {modeMenuOpen && (
                  <div className="dropdown-menu">
                    <div className="dropdown-section-label">{t(lang, 'effortLabel')}</div>
                    <div className="effort-pill-group">
                      {[
                        { id: 'low', label: t(lang, 'effortLow') },
                        { id: 'medium', label: t(lang, 'effortMedium') },
                        { id: 'high', label: t(lang, 'effortHigh') },
                      ].map((ef) => (
                        <button
                          key={ef.id}
                          type="button"
                          className={`effort-pill-btn ${state.reasoningEffort === ef.id ? 'active' : ''}`}
                          onClick={() => updateState({ reasoningEffort: ef.id })}
                        >
                          {ef.label}
                        </button>
                      ))}
                    </div>

                    <div className="dropdown-section-label dropdown-section-row">
                      <span>{t(lang, 'modelLabel')}</span>
                      <button
                        type="button"
                        className="dropdown-refresh-btn"
                        disabled={modelRefreshing}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRefreshModels();
                        }}
                      >
                        {modelRefreshing ? '...' : '↻ Auto'}
                      </button>
                    </div>
                    <div className="dropdown-models-scroll">
                      {availableModels.map((mName) => (
                        <button
                          key={mName}
                          type="button"
                          className={`dropdown-item ${activeModel === mName ? 'active' : ''}`}
                          onClick={() => applyResolvedModels(state.providerId, mName, detectedForProvider)}
                        >
                          <span className="dropdown-model-name">{mName}</span>
                          {activeModel === mName && <Check size={14} />}
                        </button>
                      ))}
                    </div>

                    <div className="dropdown-section-label">{t(lang, 'modeLabel')}</div>
                    {TUTOR_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`dropdown-item ${state.tutorMode === m.id ? 'active' : ''}`}
                        onClick={() => {
                          updateState({ tutorMode: m.id });
                          setModeMenuOpen(false);
                        }}
                      >
                        <span>{t(lang, m.key)}</span>
                        {state.tutorMode === m.id && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="pill-quiz-white-btn"
              onClick={() => openQuizSetupModal()}
            >
              <FileEdit size={14} />
              <span>{t(lang, 'createQuiz')}</span>
            </button>
          </div>
        </header>

        {/* TAB CONTENT STAGE — v0.6.6.1 liquid tab transition */}
        <div className="tab-stage" key={state.activeTab}>
        {/* TAB: CHAT & QUIZ */}
        {state.activeTab === 'chat' && (
          <>
            <div className="chat-scroll-area">
              <div className="chat-stream">
                {activeConv?.messages?.map((msg) =>
                  msg.role === 'user' ? (
                    <div key={msg.id} data-msg-id={msg.id} className="msg-row-user anim-user-slide">
                      <div className="user-bubble">
                        {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                          <div className="msg-att-row">
                            {msg.attachments.map((att) =>
                              att.kind === 'image' && att.dataUrl ? (
                                <img key={att.id} src={att.dataUrl} alt={att.name} className="msg-att-thumb" />
                              ) : (
                                <span key={att.id} className="msg-att-chip">
                                  {att.kind === 'folder' ? <FolderOpen size={12} /> : <FileText size={12} />}
                                  <span>{att.name}</span>
                                </span>
                              )
                            )}
                          </div>
                        )}
                        <div className="user-bubble-text">{String(msg.content || '').trim()}</div>
                        <div className="user-action-bar" role="toolbar" aria-label="Aksi pesan saya">
                          <button type="button" className="ai-icon-action" disabled={isSending}
                            onClick={() => handleRetryUserMessage(msg.id)}
                            title={t(lang, 'retryUserTitle')} aria-label={t(lang, 'retryUserTitle')}>
                            <RotateCw size={13} />
                          </button>
                          <button type="button" className="ai-icon-action danger" disabled={isSending}
                            onClick={() => handleDeleteUserMessage(msg.id)}
                            title={t(lang, 'deleteUserTitle')} aria-label={t(lang, 'deleteUserTitle')}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="msg-row-ai msg-ai-stack anim-ai-rise">
                      <article className="ai-card">
                        <div className="ai-card-header">
                          <div className="ai-card-identity">
                            <span className="ai-card-name">NORTH · Tutor AI</span>
                          </div>
                        </div>

                        {msg.isOffTopic && (
                          <div className="offtopic-playful-pill">
                            <Sparkles size={13} />
                            <span>{t(lang, 'offTopicBadge')}</span>
                          </div>
                        )}

                        <MarkdownView content={msg.content} />

                        {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                          <div className="agent-sources-strip">
                            <span className="agent-sources-label">
                              {msg.searchMode === 'deep' ? 'Sumber Deep Search' : 'Sumber Web'}
                            </span>
                            <div className="agent-sources-list">
                              {msg.sources.map((srcItem, sIdx) => (
                                <a
                                  key={`${msg.id}-src-${sIdx}`}
                                  href={srcItem.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="agent-source-chip"
                                  title={srcItem.title}
                                >
                                  <span className="agent-source-idx">{sIdx + 1}</span>
                                  <span>{srcItem.source || srcItem.title}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {msg.isOffTopic && msg.offTopicReminder && (
                          <div className="offtopic-reminder-box">
                            <Sparkles size={14} className="offtopic-reminder-ico" />
                            <span>{msg.offTopicReminder}</span>
                          </div>
                        )}

                        {msg.nextStep && (
                          <div className="ai-next-step-box">
                            <div>
                              <strong>{t(lang, 'nextStepLabel')}</strong> {msg.nextStep}
                            </div>
                            <div className="ai-next-step-model">
                              Model: {msg.modelLabel || `${activeModel} · ${state.reasoningEffort}`}
                            </div>
                          </div>
                        )}

                        <div className="ai-footer-bar" role="toolbar" aria-label="Aksi jawaban AI">
                          <button
                            type="button"
                            className={`ai-icon-action ${msg.rating === 'up' ? 'active-up' : ''}`}
                            onClick={() => handleRateAiMessage(msg.id, 'up')}
                            title={t(lang, 'rateUpTitle')}
                            aria-label={t(lang, 'rateUpTitle')}
                          >
                            <ThumbsUp size={15} fill={msg.rating === 'up' ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            className={`ai-icon-action ${msg.rating === 'down' ? 'active-down' : ''}`}
                            onClick={() => handleRateAiMessage(msg.id, 'down')}
                            title={t(lang, 'rateDownTitle')}
                            aria-label={t(lang, 'rateDownTitle')}
                          >
                            <ThumbsDown size={15} fill={msg.rating === 'down' ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            className={`ai-icon-action ${copiedId === msg.id ? 'active-ok' : ''}`}
                            onClick={() => handleCopyMessage(msg)}
                            title={copiedId === msg.id ? t(lang, 'copied') : t(lang, 'copy')}
                            aria-label={t(lang, 'copy')}
                          >
                            {copiedId === msg.id ? <Check size={15} /> : <Copy size={15} />}
                          </button>
                          <button
                            type="button"
                            className={`ai-icon-action ${savedAnimId === msg.id || state.savedMaterials.some((s) => s.id === msg.id) ? 'active-saved' : ''}`}
                            onClick={() => handleSaveMaterial(msg)}
                            title={savedAnimId === msg.id ? t(lang, 'saved') : t(lang, 'save')}
                            aria-label={t(lang, 'save')}
                          >
                            <Bookmark
                              size={15}
                              fill={savedAnimId === msg.id || state.savedMaterials.some((s) => s.id === msg.id) ? 'currentColor' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            className="ai-icon-action retry-playful-btn"
                            disabled={isSending}
                            onClick={() => handleRetryAiMessage(msg.id)}
                            title={t(lang, 'retryBtn')}
                            aria-label={t(lang, 'retryBtn')}
                          >
                            <RotateCw size={15} className="retry-spin-ico" />
                          </button>
                          <button
                            type="button"
                            className="ai-icon-action"
                            onClick={() => handleCreateFlashcardsFromMsg(msg)}
                            title="Jadikan Flashcard (Spaced Repetition)"
                            aria-label="Jadikan Flashcard"
                          >
                            <Layers size={15} />
                          </button>
                          <button
                            type="button"
                            className="ai-icon-action"
                            onClick={() =>
                              setMindMapData(buildMindMapFromMarkdown(activeConv?.title || 'Peta Konsep', msg.content))
                            }
                            title="Lihat Peta Konsep Interaktif"
                            aria-label="Peta Konsep"
                          >
                            <Network size={15} />
                          </button>
                          <button
                            type="button"
                            className="ai-icon-action"
                            onClick={() =>
                              exportStudySheetPdf({
                                title: activeConv?.title || 'Catatan Belajar',
                                topic: activeConv?.topic || state.profile?.topics?.[0] || 'Umum',
                                content: msg.content,
                                author: state.account?.displayName || '',
                              })
                            }
                            title="Ekspor Lembar Catatan PDF"
                            aria-label="Ekspor PDF"
                          >
                            <FileDown size={15} />
                          </button>
                          <button
                            type="button"
                            className="ai-icon-action danger"
                            onClick={() => handleDeleteAiMessage(msg.id)}
                            title={t(lang, 'deleteMsgTitle')}
                            aria-label={t(lang, 'deleteMsgTitle')}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </article>
                      {msg.quiz && msg.quiz.questions?.length > 0 && (
                        <div className="inline-quiz-wrap">
                          <div className="inline-quiz-badge">
                            <Sparkles size={13} />
                            <span>{msg.quiz.title || 'Kuis Pemahaman'}</span>
                          </div>
                          <QuizCard
                            quiz={msg.quiz}
                            lang={lang}
                            savedResult={msg.quizResult || null}
                            onComplete={(res) =>
                              handleQuizComplete({ ...res, convId: activeConv.id, msgId: msg.id })
                            }
                          />
                        </div>
                      )}
                    </div>
                  )
                )}

                {isMakingQuiz && (
                  <div className="quiz-card anim-card-scale-in">
                    <div style={{ fontWeight: 600, marginBottom: 14 }}>{t(lang, 'makingQuiz')}</div>
                    <div className="skeleton-line" style={{ width: '82%' }} />
                    <div className="skeleton-line" style={{ width: '100%', height: 42 }} />
                    <div className="skeleton-line" style={{ width: '100%', height: 42 }} />
                    <div className="skeleton-line" style={{ width: '100%', height: 42 }} />
                  </div>
                )}

                {activeConv?.isQuiz && activeConv?.quiz && !isMakingQuiz && (
                  <QuizCard
                    quiz={activeConv.quiz}
                    lang={lang}
                    savedResult={activeConv.quizResult || null}
                    onComplete={(res) =>
                      handleQuizComplete({ ...res, convId: activeConv.id })
                    }
                  />
                )}

                {isSending && (
                  <div className="msg-row-ai anim-ai-rise">
                    <div className="ai-card" style={{ padding: '16px 22px' }}>
                      <div className="ai-card-identity">
                        <img src="/logo.png" alt="" className="ai-card-logo" />
                        <span className="ai-card-name">{t(lang, 'thinking')}</span>
                        <span className="typing-dots">
                          <span className="typing-dot" />
                          <span className="typing-dot" />
                          <span className="typing-dot" />
                        </span>
                      </div>
                      {agentSteps.length > 0 && (
                        <div className="agent-trail-box">
                          {agentSteps.map((st) => (
                            <div key={st.id} className={`agent-trail-step ${st.status}`}>
                              <span className="agent-trail-dot" />
                              <span>{st.label}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {chatError && (
                  <div className="msg-row-ai anim-ai-rise">
                    <div className="ai-card" style={{ padding: '14px 20px' }}>
                      <div className="ai-error-banner ai-error-with-retry">
                        <span>{chatError}</span>
                        <button
                          type="button"
                          className="ai-error-retry-btn"
                          onClick={() => handleRetryAiMessage()}
                        >
                          <RotateCw size={13} className="retry-spin-ico" />
                          <span>{t(lang, 'retryBtn')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeConv?.messages?.length === 0 && !activeConv?.isQuiz && (
                  <div className="msg-row-ai anim-ai-rise" style={{ marginTop: 28 }}>
                    <div className="ai-card">
                      <div className="ai-card-header">
                        <div className="ai-card-identity">
                          <span className="ai-card-name">NORTH · Tutor AI</span>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                        {t(lang, 'welcomeCardPrompt')}
                      </p>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Hidden attachment pickers (Image, File, Folder) */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleAttachImages}
            />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => handleAttachFiles(e, false)}
            />
            <input
              ref={folderInputRef}
              type="file"
              webkitdirectory=""
              directory=""
              multiple
              style={{ display: 'none' }}
              onChange={(e) => handleAttachFiles(e, true)}
            />

            {/* Search-Expand Floating Composer with Inline Attachments & Stop AI */}
            <form className="composer-dock" ref={composerDockRef} onSubmit={handleSendMessage}>
              <div
                className={`composer-box ${
                  composerExpanded || composerText.length > 0 || attachments.length > 0 ? 'expanded' : ''
                } ${attachments.length > 0 ? 'has-attachments' : ''}`}
              >
                {attachments.length > 0 && (
                  <div className="composer-att-bar anim-panel-playful">
                    {attachments.map((att) =>
                      att.kind === 'image' && att.dataUrl ? (
                        <div key={att.id} className="composer-att-img-card" title={att.name}>
                          <img src={att.dataUrl} alt={att.name} className="composer-att-img-preview" />
                          <button
                            type="button"
                            className="composer-att-img-remove"
                            onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                            aria-label="Hapus lampiran"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ) : (
                        <div key={att.id} className="composer-att-chip">
                          {att.kind === 'folder' ? <FolderOpen size={13} /> : <FileText size={13} />}
                          <span className="composer-att-name">{att.name}</span>
                          <button
                            type="button"
                            className="composer-att-remove"
                            onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                            aria-label="Hapus lampiran"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}

                <div className="composer-input-row">
                  <div className="composer-attach-wrap">
                    <button
                      type="button"
                      className={`composer-attach-btn ${attachMenuOpen ? 'open' : ''}`}
                      title={t(lang, 'attachTitle')}
                      onClick={() => setAttachMenuOpen((v) => !v)}
                    >
                      <Paperclip size={16} />
                    </button>
                    {attachMenuOpen && (
                      <div className="composer-attach-popover anim-panel-playful">
                        <button type="button" className="attach-opt-btn" onClick={() => imageInputRef.current?.click()}>
                          <ImageIcon size={14} />
                          <span>{t(lang, 'attachImage')}</span>
                        </button>
                        <button type="button" className="attach-opt-btn" onClick={() => fileInputRef.current?.click()}>
                          <FileText size={14} />
                          <span>{t(lang, 'attachFile')}</span>
                        </button>
                        <button type="button" className="attach-opt-btn" onClick={() => folderInputRef.current?.click()}>
                          <FolderOpen size={14} />
                          <span>{t(lang, 'attachFolder')}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className={`composer-attach-btn feynman-composer-btn ${searchMode === 'web' ? 'active' : ''}`}
                    title={searchMode === 'web' ? 'Web Search aktif — klik untuk mematikan' : 'Aktifkan Web Search live'}
                    onClick={() => {
                      const next = searchMode === 'web' ? 'off' : 'web';
                      setSearchMode(next);
                      showToast?.(next === 'web' ? 'Web Search aktif' : 'Web Search dimatikan');
                    }}
                  >
                    <Globe size={15} />
                  </button>
                  <button
                    type="button"
                    className={`composer-attach-btn feynman-composer-btn ${searchMode === 'deep' ? 'active' : ''}`}
                    title={searchMode === 'deep' ? 'Deep Search aktif — klik untuk mematikan' : 'Aktifkan Deep Search (riset multi-sumber & baca halaman penuh)'}
                    onClick={() => {
                      const next = searchMode === 'deep' ? 'off' : 'deep';
                      setSearchMode(next);
                      showToast?.(next === 'deep' ? 'Deep Search aktif' : 'Deep Search dimatikan');
                    }}
                  >
                    <Compass size={15} />
                  </button>
                  <button
                    type="button"
                    className={`composer-attach-btn feynman-composer-btn ${state.feynmanMode ? 'active' : ''}`}
                    title={state.feynmanMode ? 'Mode Ajari Balik (Feynman) aktif — klik untuk kembali ke tutor normal' : 'Aktifkan Mode Ajari Balik (Feynman)'}
                    onClick={() => {
                      const next = !state.feynmanMode;
                      updateState({ feynmanMode: next });
                      showToast?.(next ? 'Mode Ajari Balik (Feynman) aktif!' : 'Mode Tutor normal aktif');
                    }}
                  >
                    <GraduationCap size={16} />
                  </button>
                  <input
                    ref={composerInputRef}
                    type="text"
                    className="composer-input"
                    placeholder={t(lang, 'askPlaceholder')}
                    value={composerText}
                    onPaste={handleComposerPaste}
                    onFocus={() => setComposerExpanded(true)}
                    onBlur={() => {
                      if (!composerText.trim() && attachments.length === 0) setComposerExpanded(false);
                    }}
                    onChange={(e) => setComposerText(e.target.value)}
                  />
                  {!composerExpanded && !composerText && attachments.length === 0 && (
                    <span className="composer-kbd-hint">{modKey} K</span>
                  )}
                  {isSending ? (
                    <button
                      type="button"
                      className="composer-stop-btn"
                      onClick={handleStopGeneration}
                      title={t(lang, 'stopBtn')}
                      aria-label={t(lang, 'stopBtn')}
                    >
                      <Square size={14} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="composer-send-btn"
                      disabled={!composerText.trim() && attachments.length === 0}
                      aria-label={t(lang, 'sendLabel')}
                    >
                      <ArrowRight size={17} />
                    </button>
                  )}
                </div>
              </div>
            </form>
          </>
        )}

        {/* TAB: PROGRES BELAJAR (EXACT SCULPTED MOUNTAIN + REAL ZERO-START STATS) */}
        {state.activeTab === 'progress' && (
          <div key="tab-progress" className="progress-scroll-area anim-panel-playful">
            <div className="progress-card anim-card-scale-in">
              <div className="progress-head">
                <div>
                  <h2 className="progress-title">{progressHeading}</h2>
                  <p className="progress-subtitle">
                    {t(lang, 'progressSummary')} · {t(lang, progressRange)}
                  </p>
                </div>

                {state.progress.topics.length > 0 && (
                  <TopicGlassSelect
                    value={selectedTopicObj?.name || ''}
                    options={state.progress.topics.map((tItem) => tItem.name)}
                    onChange={(e) => setSelectedTopicName(e.target.value)}
                  />
                )}
              </div>

              {selectedTopicObj ? (
                <MountainProgress topic={selectedTopicObj} lang={lang} />
              ) : (
                <div className="empty-state-box" style={{ margin: '12px 0 20px', textAlign: 'center', padding: '28px 20px' }}>
                  <p style={{ margin: '0 0 12px', color: 'var(--ink-2)', fontSize: 14 }}>
                    Belum ada topik belajar yang tercatat. Mulai chat tentang materi yang ingin kamu pelajari atau atur topik di Profil Belajar.
                  </p>
                  <button type="button" className="btn-dark-solid" onClick={() => handleNewChat()}>
                    <span>{t(lang, 'newChat')}</span>
                  </button>
                </div>
              )}

              <div className="stats-grid">
                <div className="stat-card" style={{ animationDelay: '0.06s' }}>
                  <div className="stat-value">
                    {formatMinutes(state.progress.studyMinutes, lang)}
                  </div>
                  <div className="stat-label">{t(lang, 'studyTime')}</div>
                </div>
                <div className="stat-card" style={{ animationDelay: '0.14s' }}>
                  <div className="stat-value">
                    {streakLast7} {t(lang, 'fromText')} 7 {t(lang, 'daysUnit')}
                  </div>
                  <div className="stat-label">{t(lang, 'consistency')}</div>
                </div>
                <div className="stat-card" style={{ animationDelay: '0.22s' }}>
                  <div className="stat-value">{quizAccuracyPct}%</div>
                  <div className="stat-label">{t(lang, 'quizAccuracy')}</div>
                </div>
              </div>

              <h3 className="topics-section-title">{t(lang, 'learningTopics')}</h3>
              <div className="topic-rows">
                {state.progress.topics.map((tItem, idx) => (
                  <div key={tItem.name} className="topic-row">
                    <div className="topic-row-meta">
                      <strong>{tItem.name}</strong> · {formatMinutes(tItem.minutes, lang)} ·{' '}
                      {t(lang, 'quizAccuracy')} {tItem.quizAccuracy}%
                    </div>
                    <div className="topic-row-right">
                      <div className="topic-bar-track">
                        <div
                          className="topic-bar-fill"
                          style={{
                            width: `${tItem.percent}%`,
                            animationDelay: `${0.12 + idx * 0.08}s`,
                          }}
                        />
                      </div>
                      <span className="topic-pct">{tItem.percent}%</span>
                      <button
                        type="button"
                        className="topic-open-btn"
                        onClick={() => handleOpenTopicAutoStart(tItem.name)}
                      >
                        <span>{t(lang, 'open')}</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: IN-APP AI PROVIDERS & LIVE PACKAGE USAGE */}
        {state.activeTab === 'providers' && (
          <ProvidersHub
            lang={lang}
            state={state}
            activeProvider={activeProvider}
            activeModel={activeModel}
            updateState={updateState}
            applyResolvedModels={applyResolvedModels}
            showToast={showToast}
          />
        )}

        {/* TAB: MY ACCOUNT (BESPOKE ALPINE STUDIO PASSPORT) */}
        {(state.activeTab === 'account' || state.activeTab === 'profile') && (
          <div key="tab-account" className="progress-scroll-area anim-panel-playful">
            <div className="inner-panel-card acct-card acct-passport">
              <div className="acct-header-row acct-passport-head">
                <div className="acct-identity">
                  <div
                    className="acct-medallion"
                    onClick={() => avatarFileInputRef.current?.click()}
                    title="Klik untuk ganti foto profil"
                  >
                    <div className="acct-medallion-ring" />
                    {(editingAccount ? acctPhotoDraft : state.account?.avatarDataUrl) ? (
                      <img
                        src={editingAccount ? acctPhotoDraft : state.account.avatarDataUrl}
                        alt=""
                        className="acct-medallion-photo"
                      />
                    ) : (
                      <div
                        className="acct-medallion-emblem"
                        style={{
                          '--accent-tint': editingAccount
                            ? acctColorDraft
                            : state.account?.avatarColor || '#3b82f6',
                        }}
                      >
                        <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                          <path d="M5 26L15 11L21 20L25 15L31 26H5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                          <circle cx="24.5" cy="9.5" r="2.2" fill="currentColor" opacity="0.8" />
                        </svg>
                      </div>
                    )}
                    <span className="acct-medallion-cam" aria-hidden="true">
                      <Camera size={12} />
                    </span>
                  </div>

                  <div className="acct-identity-text">
                    <div className="acct-eyebrow-row">
                      <span className="acct-rank-tag">
                        {(state.progress.studyMinutes || 0) >= 120
                          ? t(lang, 'rankSummitSeeker')
                          : (state.progress.studyMinutes || 0) >= 30
                            ? t(lang, 'rankRidgeWalker')
                            : t(lang, 'rankBaseCamp')}
                      </span>
                      <span className="acct-status-pill">
                        <span className="acct-status-dot" />
                        <span>{t(lang, 'localMode')}</span>
                      </span>
                    </div>
                    <h2 className="acct-display-name">
                      {state.account?.displayName?.trim() || t(lang, 'defaultDisplayName')}
                    </h2>
                    <p className="acct-bio">
                      {state.account?.bio?.trim() || t(lang, 'defaultBio')}
                    </p>
                    <span className="acct-joined">
                      {t(lang, 'joinedSince')} {state.account?.joinedAt || todayISO()}
                    </span>
                  </div>
                </div>

                {!editingAccount && (
                  <button
                    type="button"
                    className="btn-white-outline acct-edit-trigger"
                    onClick={() => {
                      setAcctNameDraft(state.account?.displayName || '');
                      setAcctBioDraft(state.account?.bio || '');
                      setAcctColorDraft(state.account?.avatarColor || '#1d4ed8');
                      setAcctPhotoDraft(state.account?.avatarDataUrl || '');
                      setEditingAccount(true);
                    }}
                  >
                    <Edit3 size={14} />
                    <span>{t(lang, 'editAccountBtn')}</span>
                  </button>
                )}
              </div>

              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleAvatarFileChange}
              />

              {editingAccount && (
                <div className="acct-editor anim-ai-rise">
                  <div className="acct-photo-row">
                    <span className="acct-field-label">{t(lang, 'photoLabel')}</span>
                    <div className="acct-photo-actions">
                      <button
                        type="button"
                        className="btn-white-outline"
                        onClick={() => avatarFileInputRef.current?.click()}
                      >
                        <Camera size={14} />
                        <span>{t(lang, 'uploadPhotoBtn')}</span>
                      </button>
                      {acctPhotoDraft && (
                        <button
                          type="button"
                          className="btn-white-outline"
                          onClick={() => setAcctPhotoDraft('')}
                        >
                          <Trash2 size={14} />
                          <span>{t(lang, 'removePhotoBtn')}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="acct-editor-grid">
                    <div className="account-field">
                      <label>{t(lang, 'displayNameLabel')}</label>
                      <input
                        type="text"
                        className="onb-custom-input"
                        placeholder={t(lang, 'defaultDisplayName')}
                        value={acctNameDraft}
                        onChange={(e) => setAcctNameDraft(e.target.value)}
                      />
                    </div>
                    <div className="account-field">
                      <label>{t(lang, 'bioLabel')}</label>
                      <input
                        type="text"
                        className="onb-custom-input"
                        placeholder={t(lang, 'defaultBio')}
                        value={acctBioDraft}
                        onChange={(e) => setAcctBioDraft(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="account-field">
                    <label>{t(lang, 'avatarColorLabel')}</label>
                    <div className="avatar-swatch-row">
                      {AVATAR_COLORS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          className={`avatar-swatch ${acctColorDraft === col ? 'active' : ''}`}
                          style={{ background: col }}
                          onClick={() => setAcctColorDraft(col)}
                          aria-label={col}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="account-edit-actions">
                    <button
                      type="button"
                      className="btn-dark-solid"
                      onClick={() => {
                        saveMediaAsset('avatar', acctPhotoDraft || '').catch(() => {});
                        updateState((prev) => ({
                          ...prev,
                          account: {
                            ...prev.account,
                            displayName: acctNameDraft.trim(),
                            bio: acctBioDraft.trim(),
                            avatarColor: acctColorDraft,
                            avatarDataUrl: acctPhotoDraft,
                          },
                        }));
                        setEditingAccount(false);
                        showToast(t(lang, 'saved'));
                      }}
                    >
                      {t(lang, 'saveAccountBtn')}
                    </button>
                    <button
                      type="button"
                      className="btn-white-outline"
                      onClick={() => setEditingAccount(false)}
                    >
                      {t(lang, 'cancelBtn')}
                    </button>
                  </div>
                </div>
              )}

              {/* Clean inline metric strip (no cluttered nested boxes) */}
              <div className="acct-metrics-strip">
                <div className="acct-metric">
                  <span className="acct-metric-val">{state.conversations.length}</span>
                  <span className="acct-metric-lbl">{t(lang, 'statConversations')}</span>
                </div>
                <div className="acct-metric">
                  <span className="acct-metric-val">{state.savedMaterials.length}</span>
                  <span className="acct-metric-lbl">{t(lang, 'statSaved')}</span>
                </div>
                <div className="acct-metric">
                  <span className="acct-metric-val">{state.progress.quizTotal || 0}</span>
                  <span className="acct-metric-lbl">{t(lang, 'statQuizzes')}</span>
                </div>
                <div className="acct-metric">
                  <span className="acct-metric-val">{formatMinutes(state.progress.studyMinutes, lang)}</span>
                  <span className="acct-metric-lbl">{t(lang, 'studyTime')}</span>
                </div>
              </div>

              {/* Merged Learning Profile Section inside My Account */}
              <div className="acct-lp-section">
                <div className="acct-lp-head">
                  <div>
                    <h3 className="acct-lp-title">{t(lang, 'learningProfile')}</h3>
                    <p className="acct-lp-sub">{t(lang, 'profileSub')}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-white-outline"
                    onClick={() => {
                      setOnboardingOrigin('profile');
                      setOnbStep(0);
                      updateState({ screen: 'onboarding' });
                    }}
                  >
                    <Edit3 size={14} />
                    <span>{t(lang, 'editOnboardingBtn')}</span>
                  </button>
                </div>

                <div className="lp-topics-band">
                  <div className="lp-band-label">{t(lang, 'focusTopicLabel')}</div>
                  <div className="lp-topic-pills">
                    {(state.profile.topics && state.profile.topics.length ? state.profile.topics : ['Umum']).map((tp, idx) => (
                      <span
                        key={translateProfileValue('topics', tp, lang)}
                        className="lp-topic-pill"
                        style={{ animationDelay: `${idx * 45}ms` }}
                      >
                        <span className="lp-topic-dot" />
                        {tp}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="lp-spec-grid">
                  <div className="lp-spec-cell">
                    <span className="lp-spec-k">{t(lang, 'currentLevelLabel')}</span>
                    <strong className="lp-spec-v">{translateProfileValue('level', state.profile.level, lang) || translateProfileValue('level', 'Pemula', lang)}</strong>
                  </div>
                  <div className="lp-spec-cell">
                    <span className="lp-spec-k">{t(lang, 'dailyTargetLabel')}</span>
                    <strong className="lp-spec-v">{translateProfileValue('dailyMinutes', state.profile.dailyMinutes, lang) || '30 menit'}</strong>
                  </div>
                  <div className="lp-spec-cell">
                    <span className="lp-spec-k">{t(lang, 'explainStyleLabel')}</span>
                    <strong className="lp-spec-v">{translateProfileValue('style', state.profile.style, lang) || state.tutorMode}</strong>
                  </div>
                  <div className="lp-spec-cell">
                    <span className="lp-spec-k">{t(lang, 'learningGoalLabel')}</span>
                    <strong className="lp-spec-v">{translateProfileValue('goal', state.profile.goal, lang) || 'Membangun pemahaman bertahap'}</strong>
                  </div>
                </div>
              </div>

              {/* Calm hairline rows matching Profil Belajar & Settings */}
              <div className="acct-rows">
                <div className="settings-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>{t(lang, 'statProvider')}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      {activeProvider.name} ·{' '}
                      {activeApiKey || !activeProvider.needsKey
                        ? t(lang, 'keyConfigured')
                        : t(lang, 'keyMissing')}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-white-outline"
                    onClick={() => updateState({ activeTab: 'providers' })}
                  >
                    {t(lang, 'changeBtn')}
                  </button>
                </div>

                <div className="settings-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>{t(lang, 'languageThemeLabel')}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      {LANGUAGES.find((l) => l.code === lang)?.label} ·{' '}
                      {state.settings.theme === 'Gelap'
                        ? t(lang, 'themeDark')
                        : state.settings.theme === 'Sistem'
                          ? t(lang, 'themeSystem')
                          : t(lang, 'themeLight')}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-white-outline"
                    onClick={() => {
                      setSettingsTab('umum');
                      updateState({ screen: 'settings' });
                    }}
                  >
                    {t(lang, 'settings')}
                  </button>
                </div>

                <div className="settings-row">
                  <div>
                    <div style={{ fontWeight: 600 }}>{t(lang, 'localBackupLabel')}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                      {t(lang, 'storedLocally')}
                    </div>
                  </div>
                  <button type="button" className="btn-white-outline" onClick={handleExportData}>
                    {t(lang, 'downloadJsonBtn')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: FLASHCARDS */}
        {state.activeTab === 'flashcards' && (
          <FlashcardsView
            cards={flashcardsList}
            onReviewCard={handleReviewFlashcard}
            onAddCard={handleAddManualFlashcard}
            onDeleteCard={handleDeleteFlashcard}
            activeTopic={activeConv?.topic || state.profile?.topics?.[0] || ''}
          />
        )}

        {/* TAB: SAVED MATERIALS */}
        {state.activeTab === 'saved' && (
          <div key="tab-saved" className="progress-scroll-area anim-panel-playful">
            <div className="inner-panel-card anim-card-scale-in">
              <h2 className="progress-title" style={{ marginBottom: 4 }}>
                {t(lang, 'savedMaterials')}
              </h2>
              <p className="progress-subtitle" style={{ marginBottom: 18 }}>
                {t(lang, 'savedSub')}
              </p>

              {state.savedMaterials.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--ink-2)' }}>
                  {t(lang, 'savedEmpty')}
                </p>
              ) : (
                state.savedMaterials.map((item) => (
                  <div key={item.id} className="saved-card-item anim-ai-rise">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                      }}
                    >
                      <strong>{item.title}</strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="ai-mini-btn"
                          onClick={() =>
                            setMindMapData(buildMindMapFromMarkdown(item.title, item.content))
                          }
                        >
                          <Network size={13} />
                          <span>Peta Konsep</span>
                        </button>
                        <button
                          type="button"
                          className="ai-mini-btn"
                          onClick={() =>
                            exportStudySheetPdf({
                              title: item.title,
                              topic: item.topic || 'Umum',
                              content: item.content,
                              author: state.account?.displayName || '',
                            })
                          }
                        >
                          <FileDown size={13} />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          className="ai-mini-btn"
                          onClick={() =>
                            exportStudySheetMarkdown({
                              title: item.title,
                              topic: item.topic || 'Umum',
                              content: item.content,
                              author: state.account?.displayName || '',
                            })
                          }
                        >
                          <FileText size={13} />
                          <span>.md</span>
                        </button>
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
                        <span>{t(lang, 'deleteBtn')}</span>
                      </button>
                      </div>
                    </div>
                    <MarkdownView content={item.content} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <SkillsModal
          open={skillsModalOpen}
          onClose={() => setSkillsModalOpen(false)}
          skills={activeSkills}
          onToggleSkill={handleToggleSkill}
          onAddSkill={handleAddSkill}
          onDeleteSkill={handleDeleteSkill}
          callAI={quickCallAIForSkill}
          showToast={showToast}
        />
        </div>

        {renderUpdateBanner()}
        {toastMsg && <div className="floating-toast">{toastMsg}</div>}
      </main>
    </div>
  );
}
