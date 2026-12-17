const STORAGE_KEY = 'north_state_v0624';

export const DEFAULT_PROGRESS = {
  studyMinutes: 0,
  activeDays: [], // ISO date strings YYYY-MM-DD when user actually studied
  quizCorrect: 0,
  quizTotal: 0,
  topics: [
    {
      name: 'Artificial Intelligence',
      peak: 'Machine Learning',
      baseLabel: 'Dasar AI',
      midLabel: 'Konsep Fundamental',
      percent: 0,
      minutes: 0,
      quizAccuracy: 0,
      quizCount: 0,
    },
  ],
};

export const DEFAULT_CONVERSATIONS = [
  {
    id: 'conv-welcome-1',
    title: 'Percakapan baru',
    topic: 'Artificial Intelligence',
    updatedAt: Date.now(),
    messages: [],
  },
];

export const DEFAULT_STATE = {
  hasOnboarded: false, // Welcome ONLY shows when false (first launch after download)
  screen: 'welcome', // 'welcome' | 'provider' | 'onboarding' | 'app' | 'settings'
  activeTab: 'chat', // 'chat' | 'profile' | 'progress' | 'saved'
  sidebarCollapsed: false,
  providerId: 'deepseek',
  apiKeys: {},
  selectedModels: {}, // per-provider model override
  reasoningEffort: 'medium', // 'low' | 'medium' | 'high'
  customConfig: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  tutorMode: 'Bebas',
  profile: {
    topics: ['Artificial Intelligence'],
    level: 'Pemula',
    goal: 'Memahami konsep dari nol sampai bisa praktik',
    style: 'Langsung ke inti + analogi sederhana',
    pace: 'Bertahap',
    examples: 'Kehidupan sehari-hari & kasus nyata',
    language: 'Bahasa Indonesia',
    dailyMinutes: '30 menit',
    schedule: 'Malam hari',
    challenge: 'Istilah teknis yang membingungkan',
    quizStyle: 'Pilihan ganda + penjelasan singkat',
  },
  settings: {
    language: 'id', // 10-language code
    theme: 'Terang', // 'Terang' | 'Gelap' | 'Sistem'
    background: 'Langit & Awan',
    resumeLastChat: true,
    autoSaveLocal: true,
    quizSound: true,
  },
  conversations: DEFAULT_CONVERSATIONS,
  activeConversationId: 'conv-welcome-1',
  savedMaterials: [],
  progress: DEFAULT_PROGRESS,
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);

    const hasAnyKey =
      parsed.apiKeys && Object.values(parsed.apiKeys).some((v) => typeof v === 'string' && v.trim().length > 0);
    const onboarded = Boolean(parsed.hasOnboarded || hasAnyKey);

    const merged = {
      ...DEFAULT_STATE,
      ...parsed,
      hasOnboarded: onboarded,
      // Never get stuck on welcome screen again after initial setup/login/skip!
      screen: onboarded ? 'app' : parsed.screen || 'welcome',
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      customConfig: { ...DEFAULT_STATE.customConfig, ...(parsed.customConfig || {}) },
      selectedModels: { ...(parsed.selectedModels || {}) },
      progress: {
        ...DEFAULT_PROGRESS,
        ...(parsed.progress || {}),
        activeDays: Array.isArray(parsed.progress?.activeDays) ? parsed.progress.activeDays : [],
        topics:
          Array.isArray(parsed.progress?.topics) && parsed.progress.topics.length > 0
            ? parsed.progress.topics
            : DEFAULT_PROGRESS.topics,
      },
      conversations:
        Array.isArray(parsed.conversations) && parsed.conversations.length > 0
          ? parsed.conversations
          : DEFAULT_CONVERSATIONS,
    };

    if (!merged.conversations.some((c) => c.id === merged.activeConversationId)) {
      merged.activeConversationId = merged.conversations[0].id;
    }

    return merged;
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function resetState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_STATE;
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
