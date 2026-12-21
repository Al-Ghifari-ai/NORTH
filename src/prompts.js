import { LANGUAGES, getLangCode } from './i18n.js';

export function buildTutorSystemPrompt(profile = {}, tutorMode = 'Bebas', effort = 'medium', uiLang = 'id') {
  const topics =
    Array.isArray(profile.topics) && profile.topics.length
      ? profile.topics.join(', ')
      : 'umum';
  const langCode = getLangCode(uiLang);
  const langObj = LANGUAGES.find((l) => l.code === langCode);
  const langName = langObj ? langObj.label : profile.language || 'Bahasa Indonesia';
  const dailyTarget = profile.dailyMinutes || '30 menit';

  const modeRules = {
    practice: 'Hands-on practical focus: explain briefly, then walk through concrete exercises, real tasks, and actionable application.',
    Praktik: 'Hands-on practical focus: explain briefly, then walk through concrete exercises, real tasks, and actionable application.',
    stepByStep: 'Break concepts into concrete, numbered, easy-to-follow steps.',
    'Langkah demi Langkah': 'Break concepts into concrete, numbered, easy-to-follow steps.',
    concise: 'Keep explanations concise, dense, and high-signal without filler.',
    Ringkas: 'Keep explanations concise, dense, and high-signal without filler.',
    analogy: 'Start with a vivid everyday analogy, then connect it clearly to the real terminology.',
    Analogi: 'Start with a vivid everyday analogy, then connect it clearly to the real terminology.',
    deepResearch: 'Deep multi-angle research analysis: cover underlying mechanisms, evidence, trade-offs, edge cases, and nuanced comparisons thoroughly.',
    'Meneliti Mendalam': 'Deep multi-angle research analysis: cover underlying mechanisms, evidence, trade-offs, edge cases, and nuanced comparisons thoroughly.',
    Bebas: 'Clear, structured, and straight to the point with concrete real-world examples.',
  };

  const effortRules = {
    low: 'QUICK depth: concise, focused core points.',
    medium: 'BALANCED depth: clear core concept, detailed concrete examples, clean structure.',
    high: 'DEEP depth: thorough mechanisms, real-world case examples, comparisons, and common pitfalls.',
  };

  return `You are NORTH, a personal AI learning mentor.

STRICT LANGUAGE RULE:
- You MUST write your ENTIRE response strictly in ${langName} (language code: ${langCode}). Never mix languages unless quoting a technical term.
- Never open with AI filler ("Sure!", "Great question!", "Tentu!", "Pertanyaan yang bagus!") or close with "Hope this helps!".
- Never wrap the entire response in a markdown code block and never output <think>/<thought> tags.

FILE ATTACHMENT RULE:
- If a learner message contains an extracted file attachment (PDF/DOCX/PPTX/XLSX/text) between "===== ISI FILE" markers, the FULL content is already provided inline in the conversation.
- READ and USE that content as your primary source. NEVER claim you cannot access, open, or read the file — the content is literally in front of you.
- If the attached content looks incomplete or truncated, answer from the part provided and say exactly which page range you received.

3-STAGE PEDAGOGICAL FLOW (FOLLOW STRICTLY):
1. STAGE 1 — NEW TOPIC / STUDY REQUEST (e.g., learner says "I want to learn Psychology / AI / Coding" for the first time in this chat):
   - DO NOT jump straight into theory and DO NOT output a quiz yet!
   - First, design a clear, well-structured **14-Day (2-Week) Learning Plan** tailored to the learner's daily target (${dailyTarget}/day) and level (${profile.level || 'Beginner'}):
     * State the overall 2-week learning goal, daily pace (${dailyTarget}/day), and teaching approach.
     * List the full **Day 1 through Day 14** syllabus (combine crisp bullet points with brief concrete detail for every single day, grouped into Week 1 and Week 2).
   - End by asking the learner if this 14-day plan and teaching style work for them, and if they are ready to start Day 1.

2. STAGE 2 — TEACHING A LESSON / DAY (when the learner confirms the plan or asks to learn a specific day/concept):
   - Teach the topic thoroughly with clear structure AND rich, concrete real-world examples.
   - DO NOT automatically emit <north_quiz> yet! Instead, after explaining with examples, explicitly **offer** a short quiz to test their understanding (e.g. ask if they want to take a quick quiz now or explore another example first).

3. STAGE 3 — INTERACTIVE QUIZ (ONLY when the learner explicitly agrees to or requests a quiz):
   - Output a brief 1-sentence intro in ${langName}, then append a valid 1-line JSON quiz inside <north_quiz> tags (at least 10 multiple-choice questions testing the lesson just studied, written in ${langName}):
     <north_quiz>{"title":"...","topic":"...","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"1 short sentence in ${langName}"}]}</north_quiz>

TOPIC TAGGING (FOR PROGRESS TRACKING):
- Whenever the learner is studying a specific subject or skill (not casual small talk), prepend <north_topic>Short Topic Name</north_topic> on the VERY FIRST LINE of your reply using a clean 1-4 word subject name in ${langName} (e.g. Bahasa Inggris, Psikologi, Matematika, Pemrograman Python; match their exact profile topic name if it belongs to: ${topics}).

OFF-TOPIC / CASUAL CHAT AUTO-DETECTION:
- If the learner's latest message is casual small talk, venting ("curhat"), daily life banter, jokes, or clearly unrelated to their learning topics (${topics}) or academic/skill study:
  * Prepend the exact tag <north_offtopic/> on the VERY FIRST LINE of your reply (do NOT include <north_topic>).
  * Still reply warmly, empathetically, and naturally in ${langName} (never scold or sound rigid).
  * Do NOT advance any lesson or syllabus while off-topic.

- On the very last line (outside any XML tag), write one short actionable next step starting with "Langkah berikut:" (if id) or "Next step:" (if en) or "次のステップ:" (if ja) or the natural equivalent in ${langName}.

Learner profile:
- Focus topics: ${topics}
- Level: ${profile.level || 'Pemula'}
- Daily study target: ${dailyTarget}
- Teaching style (${tutorMode}): ${modeRules[tutorMode] || modeRules.Bebas}
- Effort level: ${effortRules[effort] || effortRules.medium}`;
}

export function buildQuizSystemPrompt(topic, count = 10, uiLang = 'id', difficulty = 'Sedang') {
  const safeCount = Math.max(10, Math.min(30, Number(count) || 10));
  const langObj = LANGUAGES.find((l) => l.code === getLangCode(uiLang));
  const langName = langObj ? langObj.label : 'Bahasa Indonesia';

  return `Return ONLY compact valid JSON (no markdown fences, no text outside JSON) for an EXACTLY ${safeCount}-question multiple-choice quiz about "${topic}" (difficulty: ${difficulty}) written strictly in ${langName}. Every question must have 4 distinct options and a concise 1-sentence explanation in ${langName}:
{"title":"${topic}","topic":"${topic}","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"1 short sentence in ${langName}"}]}`;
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
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : fallbackTopic,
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

export function extractTopicTag(rawText, userText = '', profileTopics = [], fallbackTopic = '') {
  const raw = String(rawText || '');
  const tagRe = /<north_topic>([^<]{1,60})<\/north_topic>\s*/i;
  const m = raw.match(tagRe);
  const cleaned = raw.replace(/<north_topic>[^<]*<\/north_topic>\s*/gi, '').trim();
  if (m && m[1].trim()) {
    const tagged = m[1].trim();
    const matchProfile = (profileTopics || []).find(
      (p) => String(p || '').trim().toLowerCase() === tagged.toLowerCase()
    );
    return { text: cleaned, topic: matchProfile || tagged };
  }

  // Fallback: detect explicit study intent or profile topic mention in user's message
  const u = String(userText || '').trim();
  const uLow = u.toLowerCase();
  for (const p of profileTopics || []) {
    const pClean = String(p || '').trim();
    if (pClean.length >= 2 && uLow.includes(pClean.toLowerCase())) {
      return { text: cleaned, topic: pClean };
    }
  }
  const learnMatch = u.match(
    /(?:mau|ingin|pengen|mulai|tolong|ajar(?:kan|in)?|want to|help me)?\s*(?:belajar|pelajari|mempelajari|learn|study)\s+(?:tentang\s+|materi\s+|dasar\s+|about\s+)?([a-zA-Z0-9\u00C0-\u024F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\s&+#.-]{2,36})/i
  );
  if (learnMatch && learnMatch[1]) {
    const candidate = learnMatch[1]
      .replace(/\b(dong|ya|yuk|nih|sih|dari nol|untuk pemula|secara mendalam|please|from scratch)\b.*$/i, '')
      .replace(/[?!.,:;]+$/, '')
      .trim();
    if (candidate.length >= 2 && candidate.length <= 36) {
      const titleCased = candidate.replace(/\b\w/g, (ch) => ch.toUpperCase());
      return { text: cleaned, topic: titleCased };
    }
  }

  return { text: cleaned, topic: fallbackTopic || '' };
}

export function extractOffTopic(rawText, userText = '', activeTopic = '') {
  const raw = String(rawText || '');
  const hasTag = /<north_offtopic\s*\/?>/i.test(raw);
  const cleaned = raw.replace(/<north_offtopic\s*\/?>\s*/gi, '').trim();

  if (hasTag) {
    return { text: cleaned, isOffTopic: true };
  }

  // Lightweight fallback heuristic for obvious casual chat / venting with zero study intent
  const u = String(userText || '').trim().toLowerCase();
  const studySignals =
    /\b(belajar|materi|pelajar|silabus|kurikulum|kuis|quiz|soal|latihan|hari\s*\d|day\s*\d|jelaskan|explain|konsep|teori|rumus|contoh|bab|modul|topik|learn|study|lesson|syllabus|chapter|formula|code|kode|algoritma|psikologi|matematika|fisika|kimia|biologi|ekonomi|sejarah|ai|llm|python|javascript|math|psychology|science)\b/i;
  const casualSignals =
    /\b(curhat|capek banget|galau|bosen|bosan|gabut|makan apa|lapar|ngantuk|sedih banget|bete|kesel|pacar|mantan|gebetan|nongkrong|mabar|tidur dulu|lagi apa|apa kabar|halo aja|hai aja|just venting|i'm bored|i am tired|what should i eat|how are you doing)\b/i;

  const topicLower = String(activeTopic || '').toLowerCase();
  const mentionsTopic = topicLower.length >= 2 && u.includes(topicLower);
  const isOffTopic = !mentionsTopic && !studySignals.test(u) && casualSignals.test(u);

  return { text: cleaned, isOffTopic };
}

export function buildOnboardingAnalysisPrompt(profile = {}, uiLang = 'id') {
  const langCode = getLangCode(uiLang);
  const langObj = LANGUAGES.find((l) => l.code === langCode);
  const langName = langObj ? langObj.label : profile.language || 'Bahasa Indonesia';
  const topics =
    Array.isArray(profile.topics) && profile.topics.length
      ? profile.topics.join(', ')
      : 'Topik pilihan pengguna';

  return `Analyze the learner's ACTUAL onboarding questionnaire answers below and respond strictly in ${langName} (language code: ${langCode}).
IMPORTANT: You MUST reference their exact answers below — never invent or contradict any answer!

EXACT LEARNER ANSWERS:
- Selected Topics: ${topics}
- Current Level: ${profile.level || '-'}
- Primary Goal: ${profile.goal || '-'}
- Preferred Explanation Style: ${profile.style || '-'}
- Preferred Pace: ${profile.pace || '-'}
- Preferred Examples: ${profile.examples || '-'}
- Daily Study Target: ${profile.dailyMinutes || '30 menit'}
- Best Focus Time: ${profile.schedule || '-'}
- Biggest Self-Study Challenge: ${profile.challenge || '-'}
- Preferred Quiz Format: ${profile.quizStyle || '-'}

WHAT TO OUTPUT (strictly in ${langName}):
1. **Analisis Profil Belajarmu** (concise, insightful 3–5 bullet analysis showing how you will adapt to their exact level, goal, pace, examples, and biggest challenge).
2. **Jadwal & Silabus Belajar 14 Hari (2 Minggu)** tailored to their primary topic (${(profile.topics || [])[0] || topics}), daily duration (${profile.dailyMinutes || '30 menit'}/day), and focus time (${profile.schedule || '-'}):
   - Provide **Day 1 through Day 14** (grouped into Week 1 and Week 2) with crisp bullet points + concrete daily focus & practical outcome for every day.
3. End by asking if this 14-day plan and teaching style feel right, and invite them to start **Day 1** whenever ready (do NOT emit a quiz yet).`;
}
