import { LANGUAGES, getLangCode } from './i18n.js';

export function buildTutorSystemPrompt(profile = {}, tutorMode = 'Bebas', effort = 'medium', uiLang = 'id') {
  const topics =
    Array.isArray(profile.topics) && profile.topics.length
      ? profile.topics.join(', ')
      : 'umum';
  const langObj = LANGUAGES.find((l) => l.code === getLangCode(uiLang));
  const langName = langObj ? langObj.label : profile.language || 'Bahasa Indonesia';

  const modeRules = {
    Bebas: 'Jelaskan runtut, padat, dan langsung ke inti. Pakai contoh nyata atau analogi sederhana.',
    Sokratik: 'Bimbing dengan 1–2 pertanyaan pemantik setelah penjelasan singkat agar pelajar menyimpulkan sendiri.',
    'Langkah demi Langkah': 'Pecah penjelasan menjadi langkah bernomor yang konkret dan mudah diikuti.',
    Ringkas: 'Maksimal 120 kata. Langsung poin penting tanpa basa-basi.',
    Analogi: 'Jelaskan konsep lewat analogi sehari-hari dulu, lalu hubungkan ke istilah aslinya.',
  };

  const effortRules = {
    low: 'Kedalaman CEPAT: jawab singkat, padat, langsung ke poin utama (3–5 kalimat/poin).',
    medium: 'Kedalaman SEIMBANG: jelaskan konsep inti, 1 contoh konkret, dan struktur rapi.',
    high: 'Kedalaman MENDALAM: kupas mekanisme, contoh kasus, perbandingan, dan jebakan umum secara menyeluruh namun tetap jernih.',
  };

  return `Kamu adalah NORTH, tutor belajar pribadi.

Aturan wajib:
- Gunakan bahasa ${langName} yang natural, hangat, lugas seperti mentor manusia.
- DILARANG membuka dengan basa-basi AI ("Tentu!", "Pertanyaan yang bagus!", "Dengan senang hati!", "Sebagai AI...") atau menutup dengan "Semoga membantu!".
- Langsung masuk ke penjelasan inti sejak kalimat pertama.
- JANGAN pernah membungkus seluruh jawaban dalam code block markdown dan JANGAN keluarkan tag <think>/<thought>.
- Di baris paling akhir, tulis tepat satu baris:
  Langkah berikut: <satu pertanyaan latihan atau aksi singkat 1 kalimat>

Profil pelajar:
- Topik fokus: ${topics}
- Tingkat: ${profile.level || 'Pemula'}
- Gaya aktif (${tutorMode}): ${modeRules[tutorMode] || modeRules.Bebas}
- Effort aktif: ${effortRules[effort] || effortRules.medium}`;
}

export function buildQuizSystemPrompt(topic, count = 3, uiLang = 'id') {
  const langObj = LANGUAGES.find((l) => l.code === getLangCode(uiLang));
  const langName = langObj ? langObj.label : 'Bahasa Indonesia';

  return `Return ONLY compact valid JSON (no markdown, no explanation outside JSON) for a ${count}-question multiple-choice quiz about "${topic}" in ${langName}:
{"title":"Kuis ${topic}","topic":"${topic}","questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"1 short sentence"}]}`;
}

export function stripReasoningAndSlop(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  let text = rawText;

  text = text.replace(/<(think|thought|reasoning)>[\s\S]*?<\/\1>/gi, '');
  text = text.replace(/<(think|thought|reasoning)>[\s\S]*$/gi, '');

  const trimmed = text.trim();
  const outerFence = trimmed.match(/^```(?:markdown|md|text)?\n([\s\S]*?)\n```$/i);
  if (outerFence) {
    text = outerFence[1];
  }

  text = text
    .trim()
    .replace(
      /^(?:Tentu(?: saja)?!?|Baik(?:lah)?!?|Pertanyaan yang (?:sangat )?(?:bagus|menarik)!?|Dengan senang hati!?|Sure!?|Of course!?|Great question!?)\s*\n+/i,
      ''
    )
    .trim();

  return text;
}

export function extractNextStep(cleanText) {
  const lines = cleanText.split('\n');
  let nextStep = '';
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i]
      .trim()
      .match(/^(?:\*\*)?(?:Langkah berikut|Next step|次のステップ|다음 단계|下一步|Siguiente paso|Étape suivante|Nächster Schritt|الخطوة التالية|Próximo passo)(?:\*\*)?\s*:\s*(.+)$/i);
    if (m) {
      nextStep = m[1].replace(/\*\*$/g, '').trim();
    } else {
      kept.push(lines[i]);
    }
  }
  return {
    body: kept.join('\n').trim(),
    nextStep,
  };
}
