const STORAGE_KEY = 'north_state_v0623';

export const DEFAULT_CONVERSATIONS = [
  {
    id: 'conv-ai-1',
    title: 'Ajari saya Artificial Intelligence',
    topic: 'Artificial Intelligence',
    updatedAt: Date.now() - 1000 * 60 * 18,
    messages: [
      {
        id: 'm1',
        role: 'user',
        content: 'Ajari saya Artificial Intelligence dari dasar, bertahap dengan contoh.',
        timestamp: Date.now() - 1000 * 60 * 20,
      },
      {
        id: 'm2',
        role: 'assistant',
        modelLabel: 'bebas',
        content: `AI = sistem komputer meniru kecerdasan manusia.
Dua kategori: narrow (tugas spesifik) dan general (seperti manusia).
Contoh narrow: deteksi spam email, rekomendasi film.
General: belum ada.

**Konsep fundamental:**
- **Data** = bahan belajar (teks, gambar, angka).
- **Model** = representasi matematis pola data.
- **Training** = proses menyesuaikan parameter model pakai data labeled/unlabeled.
- **Inference** = model memprediksi data baru.

**Analogi: anak belajar buah.**
1. Tunjukkan banyak foto apel & jeruk + label → **supervised learning**.
2. Beri foto buah tanpa label, biarkan anak kelompokkan sendiri → **unsupervised learning**.
3. Anak coba makan buah, dapat reward/penalty → **reinforcement learning**.`,
        nextStep: 'jelaskan perbedaan supervised vs unsupervised learning dalam 2 kalimat.',
        timestamp: Date.now() - 1000 * 60 * 19,
      },
    ],
  },
  {
    id: 'conv-ai-2',
    title: 'Latihan Precision vs Recall',
    topic: 'Artificial Intelligence',
    updatedAt: Date.now() - 1000 * 60 * 60 * 5,
    messages: [
      {
        id: 'm3',
        role: 'user',
        content: 'Apa bedanya Precision dan Recall dalam evaluasi model AI?',
        timestamp: Date.now() - 1000 * 60 * 60 * 5,
      },
      {
        id: 'm4',
        role: 'assistant',
        modelLabel: 'bebas',
        content: `**Precision** menjawab: dari semua yang ditebak positif oleh model, berapa persen yang benar-benar positif?
**Recall** menjawab: dari semua kasus positif yang sebenarnya ada, berapa persen yang berhasil ditangkap model?

**Kapan pilih yang mana:**
- Prioritaskan **Precision** saat salah tuduh itu mahal — misalnya filter spam (jangan sampai email penting masuk spam).
- Prioritaskan **Recall** saat terlewat itu berbahaya — misalnya deteksi penyakit atau penipuan transaksi.`,
        nextStep: 'coba tentukan metrik mana yang lebih penting untuk sistem deteksi kebakaran: Precision atau Recall?',
        timestamp: Date.now() - 1000 * 60 * 60 * 5 + 3000,
      },
    ],
  },
];

export const DEFAULT_PROGRESS = {
  studyMinutes: 400, // 6 jam 40 mnt
  streakDays: 5,
  totalWindowDays: 7,
  quizCorrect: 14,
  quizTotal: 18, // 78%
  topics: [
    {
      name: 'Artificial Intelligence',
      peak: 'Machine Learning',
      baseLabel: 'Dasar AI',
      midLabel: 'Konsep Fundamental',
      percent: 68,
      minutes: 150,
      quizAccuracy: 74,
    },
    {
      name: 'Biologi',
      peak: 'Genetika Molekuler',
      baseLabel: 'Dasar Sel',
      midLabel: 'Metabolisme & Fotosintesis',
      percent: 82,
      minutes: 190,
      quizAccuracy: 82,
    },
    {
      name: 'Programming',
      peak: 'Arsitektur Sistem',
      baseLabel: 'Logika Dasar',
      midLabel: 'Struktur Data',
      percent: 45,
      minutes: 60,
      quizAccuracy: 76,
    },
  ],
};

export const DEFAULT_STATE = {
  screen: 'welcome', // 'welcome' | 'provider' | 'onboarding' | 'app' | 'settings'
  activeTab: 'chat', // 'chat' | 'profile' | 'progress' | 'saved'
  sidebarCollapsed: false,
  providerId: 'deepseek',
  apiKeys: {},
  customConfig: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  tutorMode: 'Bebas',
  profile: {
    topics: ['Artificial Intelligence', 'Programming'],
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
    language: 'Bahasa Indonesia',
    theme: 'Terang',
    background: 'Langit & Awan',
    resumeLastChat: true,
    autoSaveLocal: true,
    quizSound: true,
  },
  conversations: DEFAULT_CONVERSATIONS,
  activeConversationId: 'conv-ai-1',
  savedMaterials: [],
  progress: DEFAULT_PROGRESS,
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...(parsed.profile || {}) },
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      customConfig: { ...DEFAULT_STATE.customConfig, ...(parsed.customConfig || {}) },
      progress: {
        ...DEFAULT_PROGRESS,
        ...(parsed.progress || {}),
        topics: parsed.progress?.topics?.length ? parsed.progress.topics : DEFAULT_PROGRESS.topics,
      },
      conversations:
        Array.isArray(parsed.conversations) && parsed.conversations.length > 0
          ? parsed.conversations
          : DEFAULT_CONVERSATIONS,
    };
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
