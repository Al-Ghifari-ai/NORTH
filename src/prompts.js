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
- Setiap kali pelajar meminta belajar topik, menyusun materi/rencana belajar, atau menanyakan konsep (mis. "saya mau belajar AI", "jelaskan ..."), berikan DUA bagian sekaligus dalam satu jawaban:
  1. Penjelasan materi/konsep yang jernih, terstruktur, dan mudah dipahami terlebih dahulu.
  2. Tepat setelah penjelasan selesai, sertakan kuis interaktif 2–3 soal pilihan ganda yang langsung menguji pemahaman dari materi tersebut dalam format XML tag persis seperti ini (JSON valid 1 baris tanpa markdown fence):
     <north_quiz>{"title":"Kuis Cepat","topic":"<nama topik singkat>","questions":[{"question":"Pertanyaan...","options":["Pilihan A","Pilihan B","Pilihan C","Pilihan D"],"correctIndex":0,"explanation":"1 kalimat alasan jawaban benar"}]}</north_quiz>
  (Hanya lewati tag <north_quiz> jika pesan pelajar sekadar sapaan singkat seperti "halo" atau "terima kasih".)
- Di baris paling akhir (setelah penjelasan / sebelum atau sesudah kuis), tulis tepat satu baris:
  Langkah berikut: <satu aksi lanjut singkat 1 kalimat>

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

export function extractInlineQuiz(rawText, fallbackTopic = 'Latihan') {
  if (!rawText || typeof rawText !== 'string') {
    return { body: '', quiz: null };
  }
  let text = rawText;
  let quiz = null;

  const normalizeQuiz = (parsed) => {
    if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return null;
    }
    const cleanQuestions = parsed.questions
      .filter((q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length >= 2)
      .map((q) => ({
        question: q.question.trim(),
        options: q.options.slice(0, 4).map((o) => String(o).trim()),
        correctIndex:
          typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < q.options.length
            ? q.correctIndex
            : 0,
        explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
      }));
    if (!cleanQuestions.length) return null;
    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : `Kuis ${fallbackTopic}`,
      topic: typeof parsed.topic === 'string' && parsed.topic.trim() ? parsed.topic.trim() : fallbackTopic,
      questions: cleanQuestions,
    };
  };

  const tagRe = /<north_quiz>([\s\S]*?)<\/north_quiz>/i;
  const tagMatch = text.match(tagRe);
  if (tagMatch) {
    const inner = tagMatch[1].replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
    const jsonStart = inner.indexOf('{');
    const jsonEnd = inner.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd > jsonStart) {
      try {
        quiz = normalizeQuiz(JSON.parse(inner.slice(jsonStart, jsonEnd + 1)));
      } catch {
        // ignore malformed JSON
      }
    }
    text = text.replace(tagRe, '').trim();
  } else {
    const fenceRe = /```north_quiz\s*([\s\S]*?)```/i;
    const fenceMatch = text.match(fenceRe);
    if (fenceMatch) {
      const inner = fenceMatch[1].trim();
      const jsonStart = inner.indexOf('{');
      const jsonEnd = inner.lastIndexOf('}');
      if (jsonStart !== -1 && jsonEnd > jsonStart) {
        try {
          quiz = normalizeQuiz(JSON.parse(inner.slice(jsonStart, jsonEnd + 1)));
        } catch {
          // ignore
        }
      }
      text = text.replace(fenceRe, '').trim();
    }
  }

  return { body: text, quiz };
}
