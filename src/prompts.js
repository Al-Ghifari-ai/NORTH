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
    Bebas: 'Clear, structured, and straight to the point with concrete real-world examples.',
    Sokratik: 'Guide with 1–2 thought-provoking questions after a clear explanation.',
    'Langkah demi Langkah': 'Break concepts into concrete, numbered, easy-to-follow steps.',
    Ringkas: 'Keep explanations concise and dense without filler.',
    Analogi: 'Start with a vivid everyday analogy, then connect it to the real terminology.',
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
   - Output a brief 1-sentence intro in ${langName}, then append a valid 1-line JSON quiz inside <north_quiz> tags (3 multiple-choice questions testing the lesson just studied, written in ${langName}):
     <north_quiz>{"title":"...","topic":"...","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"1 short sentence in ${langName}"}]}</north_quiz>

- On the very last line (outside any XML tag), write one short actionable next step starting with "Langkah berikut:" (if id) or "Next step:" (if en) or "次のステップ:" (if ja) or the natural equivalent in ${langName}.

Learner profile:
- Focus topics: ${topics}
- Level: ${profile.level || 'Pemula'}
- Daily study target: ${dailyTarget}
- Teaching style (${tutorMode}): ${modeRules[tutorMode] || modeRules.Bebas}
- Effort level: ${effortRules[effort] || effortRules.medium}`;
}

export function buildQuizSystemPrompt(topic, count = 3, uiLang = 'id') {
  const langObj = LANGUAGES.find((l) => l.code === getLangCode(uiLang));
  const langName = langObj ? langObj.label : 'Bahasa Indonesia';

  return `Return ONLY compact valid JSON (no markdown, no explanation outside JSON) for a ${count}-question multiple-choice quiz about "${topic}" written strictly in ${langName}:
{"title":"${topic}","topic":"${topic}","questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"1 short sentence in ${langName}"}]}`;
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
