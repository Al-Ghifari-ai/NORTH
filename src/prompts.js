export function buildTutorSystemPrompt(profile = {}, tutorMode = 'Bebas') {
  const topics = Array.isArray(profile.topics) && profile.topics.length
    ? profile.topics.join(', ')
    : 'umum';
  const lang = profile.language || 'Bahasa Indonesia';

  const modeRules = {
    Bebas: 'Jelaskan runtut, padat, dan langsung ke inti. Pakai contoh nyata atau analogi sederhana.',
    Sokratik: 'Bimbing dengan 1–2 pertanyaan pemantik setelah penjelasan singkat agar pelajar menyimpulkan sendiri.',
    'Langkah demi Langkah': 'Pecah penjelasan menjadi langkah bernomor yang konkret dan mudah diikuti.',
    Ringkas: 'Maksimal 120 kata. Langsung poin penting tanpa basa-basi.',
    Analogi: 'Jelaskan konsep lewat analogi sehari-hari dulu, lalu hubungkan ke istilah aslinya.',
  };

  return `Kamu adalah NORTH, tutor belajar pribadi.

Gaya bahasa (WAJIB):
- Jawab dalam ${lang} yang natural, lugas, dan enak dibaca seperti mentor manusia.
- DILARANG membuka jawaban dengan basa-basi AI seperti "Tentu!", "Pertanyaan yang bagus!", "Dengan senang hati!", "Sebagai AI...", atau menutup dengan "Semoga membantu!".
- Langsung masuk ke penjelasan inti dari kalimat pertama.
- Gunakan paragraf pendek (1–3 kalimat), daftar bullet untuk konsep kunci, dan analogi konkret jika membantu.
- JANGAN pernah membungkus seluruh jawaban dalam code block markdown atau mengeluarkan tag <think> / proses berpikir internal.
- Di baris paling akhir, tulis tepat satu baris tantangan/langkah lanjut dengan format:
  Langkah berikut: <satu pertanyaan latihan atau aksi singkat 1 kalimat>

Profil pelajar:
- Topik fokus: ${topics}
- Tingkat: ${profile.level || 'Pemula'}
- Tujuan: ${profile.goal || 'Memahami konsep dari dasar'}
- Gaya belajar: ${profile.style || 'Langsung ke inti'}
- Mode aktif (${tutorMode}): ${modeRules[tutorMode] || modeRules.Bebas}`;
}

export function buildQuizSystemPrompt(topic, count = 3) {
  return `Kamu pembuat kuis NORTH. Buat tepat ${count} soal pilihan ganda tentang "${topic}" dalam Bahasa Indonesia yang jernih, akurat, dan bebas basa-basi.

Balas HANYA dengan JSON valid tanpa markdown fence, tanpa teks pembuka/penutup, dengan struktur persis:
{
  "title": "Kuis ${topic}",
  "topic": "${topic}",
  "questions": [
    {
      "question": "Pertanyaan singkat dan jelas?",
      "options": ["Opsi A", "Opsi B", "Opsi C", "Opsi D"],
      "correctIndex": 1,
      "explanation": "Penjelasan ringkas 1 kalimat kenapa jawaban itu benar."
    }
  ]
}`;
}

export function stripReasoningAndSlop(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  let text = rawText;

  // Strip <think>...</think>, <thought>...</thought>, <reasoning>...</reasoning>
  text = text.replace(/<(think|thought|reasoning)>[\s\S]*?<\/\1>/gi, '');
  // Handle unclosed <think> if model truncated
  text = text.replace(/<(think|thought|reasoning)>[\s\S]*$/gi, '');

  // Strip stray outer markdown fence if the entire reply was wrapped in ```markdown ... ```
  const trimmed = text.trim();
  const outerFence = trimmed.match(/^```(?:markdown|md|text)?\n([\s\S]*?)\n```$/i);
  if (outerFence) {
    text = outerFence[1];
  }

  // Remove common robotic AI-slop openers
  text = text
    .trim()
    .replace(/^(?:Tentu(?: saja)?!?|Baik(?:lah)?!?|Pertanyaan yang (?:sangat )?(?:bagus|menarik)!?|Dengan senang hati!?|Halo!?\s*Saya NORTH[^.\n]*\.)\s*\n+/i, '')
    .trim();

  return text;
}

export function extractNextStep(cleanText) {
  const lines = cleanText.split('\n');
  let nextStep = '';
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].trim().match(/^(?:\*\*)?Langkah berikut(?:\*\*)?\s*:\s*(.+)$/i);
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
