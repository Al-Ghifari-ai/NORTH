const STORAGE_KEY = 'north_state_v0624';

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const DEFAULT_PROGRESS = {
  studyMinutes: 0,
  activeDays: [],
  quizCorrect: 0,
  quizTotal: 0,
  topics: [],
};

export const DEFAULT_CONVERSATIONS = [
  {
    id: 'conv-welcome-1',
    title: 'Chat baru',
    topic: '',
    updatedAt: Date.now(),
    messages: [],
  },
];

export const DEFAULT_ACCOUNT = {
  displayName: '',
  bio: '',
  avatarColor: '#1d4ed8',
  avatarDataUrl: '',
  joinedAt: todayISO(),
};

export const DEFAULT_STATE = {
  hasOnboarded: false,
  screen: 'welcome', // 'welcome' | 'provider' | 'onboarding' | 'app' | 'settings'
  activeTab: 'chat', // 'chat' | 'profile' | 'progress' | 'saved' | 'account'
  sidebarCollapsed: false,
  providerId: 'deepseek',
  apiKeys: {},
  selectedModels: {},
  detectedModels: {},
  reasoningEffort: 'medium',
  customConfig: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  tutorMode: 'free',
  account: DEFAULT_ACCOUNT,
  profile: {
    topics: [],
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
    language: 'en',
    theme: 'Terang',
    background: 'Langit & Awan',
    resumeLastChat: true,
    autoSaveLocal: true,
    quizSound: true,
  },
  conversations: DEFAULT_CONVERSATIONS,
  activeConversationId: 'conv-welcome-1',
  savedMaterials: [],
  flashcards: [],
  spaces: [],
  activeSpaceId: 'all',
  feynmanMode: false,
  progress: DEFAULT_PROGRESS,
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);

    const hasAnyKey =
      parsed.apiKeys &&
      Object.values(parsed.apiKeys).some((v) => typeof v === 'string' && v.trim().length > 0);
    const onboarded = Boolean(parsed.hasOnboarded || hasAnyKey);

    // Migrate old tutorMode string keys if needed
    const modeMap = {
      Bebas: 'free',
      Sokratik: 'socratic',
      'Langkah demi Langkah': 'stepByStep',
      Ringkas: 'concise',
      Analogi: 'analogy',
    };
    const normalizedMode = modeMap[parsed.tutorMode] || parsed.tutorMode || 'free';

    // Clear known deprecated/EOL legacy model overrides so live /models auto-detect picks active ones
    const selectedModels = { ...(parsed.selectedModels || {}) };
    if (selectedModels.gemini === 'gemini-2.0-flash' || selectedModels.gemini === 'gemini-2.5-flash') {
      delete selectedModels.gemini;
    }
    if (selectedModels.antigravity === 'gemini-2.5-pro' || selectedModels.antigravity === 'gemini-2.5-flash') {
      delete selectedModels.antigravity;
    }
    if (selectedModels.nvidia === 'meta/llama-3.1-70b-instruct' || selectedModels.nvidia === 'meta/llama-3.3-70b-instruct') {
      delete selectedModels.nvidia;
    }
    const detectedModels = { ...(parsed.detectedModels || {}) };

    const merged = {
      ...DEFAULT_STATE,
      ...parsed,
      hasOnboarded: onboarded,
      screen: onboarded ? 'app' : parsed.screen || 'welcome',
      tutorMode: normalizedMode,
      account: { ...DEFAULT_ACCOUNT, ...(parsed.account || {}) },
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      customConfig: { ...DEFAULT_STATE.customConfig, ...(parsed.customConfig || {}) },
      selectedModels,
      detectedModels,
      progress: (() => {
        const profileTopics = Array.isArray(parsed.profile?.topics) ? parsed.profile.topics : [];
        const profileSet = new Set(profileTopics.map((x) => String(x || '').trim().toLowerCase()));
        const rawTopics = Array.isArray(parsed.progress?.topics) ? parsed.progress.topics : [];
        const cleanedTopics = rawTopics.filter((tItem) => {
          const nm = String(tItem?.name || '').trim().toLowerCase();
          if (!nm) return false;
          // Drop legacy default "Artificial Intelligence" if the user never picked it in their profile and never took a quiz on it
          if (nm === 'artificial intelligence' && !profileSet.has(nm) && (tItem.quizCount || 0) === 0) {
            return false;
          }
          return true;
        });
        return {
          ...DEFAULT_PROGRESS,
          ...(parsed.progress || {}),
          activeDays: Array.isArray(parsed.progress?.activeDays) ? parsed.progress.activeDays : [],
          topics: cleanedTopics,
        };
      })(),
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

const MEDIA_DB_NAME = 'north_media_db';
const MEDIA_STORE_NAME = 'assets';

function openMediaDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(MEDIA_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
        db.createObjectStore(MEDIA_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaAsset(key, value) {
  try {
    const db = await openMediaDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      if (value) tx.objectStore(MEDIA_STORE_NAME).put(value, key);
      else tx.objectStore(MEDIA_STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore in non-browser/test environments
  }
}

export async function loadMediaAsset(key) {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || '');
      req.onerror = () => reject(req.error);
    });
  } catch {
    return '';
  }
}

let persistQueue = Promise.resolve();

export function saveState(state) {
  try {
    // Offload large data URLs to IndexedDB so localStorage NEVER hits 5MB quota and loses avatar/4K wallpaper!
    const compact = {
      ...state,
      account: state.account
        ? {
            ...state.account,
            avatarDataUrl:
              typeof state.account.avatarDataUrl === 'string' &&
              state.account.avatarDataUrl.startsWith('data:') &&
              state.account.avatarDataUrl.length > 60000
                ? 'idb://avatar'
                : state.account.avatarDataUrl,
          }
        : state.account,
      settings: state.settings
        ? {
            ...state.settings,
            customBgDataUrl:
              typeof state.settings.customBgDataUrl === 'string' &&
              state.settings.customBgDataUrl.startsWith('data:') &&
              state.settings.customBgDataUrl.length > 60000
                ? 'idb://custom_bg'
                : state.settings.customBgDataUrl,
          }
        : state.settings,
    };
    const mediaWrites = [];
    if (
      typeof state.account?.avatarDataUrl === 'string' &&
      state.account.avatarDataUrl.startsWith('data:')
    ) {
      mediaWrites.push(saveMediaAsset('avatar', state.account.avatarDataUrl));
    }
    if (
      typeof state.settings?.customBgDataUrl === 'string' &&
      state.settings.customBgDataUrl.startsWith('data:')
    ) {
      mediaWrites.push(saveMediaAsset('custom_bg', state.settings.customBgDataUrl));
    }
    // v0.6.7.2 — marker 'idb://' baru ditulis ke localStorage SETELAH asset
    // benar-benar tersimpan di IndexedDB. Sebelumnya marker langsung ditulis
    // padahal saveMediaAsset masih berjalan (fire-and-forget): kalau app
    // ditutup/relaunch di tengah penulisan, IndexedDB kosong tapi localStorage
    // sudah menunjuk 'idb://' -> wallpaper & foto hilang setelah restart.
    // Rantai persistQueue menjaga urutan tulis (yang terakhir selalu menang).
    persistQueue = persistQueue
      .catch(() => {})
      .then(() => Promise.all(mediaWrites).catch(() => {}))
      .then(() => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
        } catch {
          // ignore quota errors
        }
      });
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
