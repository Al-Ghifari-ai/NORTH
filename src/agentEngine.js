/**
 * NORTH v0.8.0 — Agentic Learning Engine (Web Search, Deep Search, & Auto-Create Skills)
 * Inspired by Hermes Agent / OpenClaw modular skill architecture, running natively via Tauri Rust tools.
 */

function getTauriInvoke() {
  if (typeof window === 'undefined') return null;
  if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
    return window.__TAURI_INTERNALS__.invoke;
  }
  if (window.__TAURI__?.core?.invoke) {
    return window.__TAURI__.core.invoke;
  }
  return null;
}

export const DEFAULT_SKILLS = [
  {
    id: 'skill_pdf_mentor',
    name: 'Mentor Bedah Modul & PDF',
    description: 'Menganalisis modul belajar/PDF berdasarkan akurasi ilmiah, struktur pedagogis, dan studi kasus nyata.',
    instruction:
      'Ketika pengguna melampirkan modul/PDF atau materi belajar, bedah secara terstruktur: (1) Ringkasan inti per bagian, (2) Evaluasi ketepatan konsep & potensi miskonsepsi, (3) Contoh konkret & studi kasus, (4) Pertanyaan refleksi singkat.',
    enabled: true,
    builtIn: true,
  },
  {
    id: 'skill_deep_researcher',
    name: 'Peneliti Kritis & Sumber',
    description: 'Selalu memverifikasi klaim dari sumber web yang ditemukan dan menyertakan sitasi sumber secara jelas.',
    instruction:
      'Saat menggunakan hasil Web Search atau Deep Search, prioritaskan fakta terbaru yang terverifikasi, bedakan fakta dari opini, dan cantumkan sitasi ringkas [1], [2] merujuk pada daftar sumber.',
    enabled: true,
    builtIn: true,
  },
  {
    id: 'skill_analogy_master',
    name: 'Penjelas Analogi Sederhana',
    description: 'Menjelaskan teori rumit menggunakan analogi kehidupan sehari-hari sebelum masuk ke definisi formal.',
    instruction:
      'Mulai penjelasan konsep abstrak dengan satu analogi sehari-hari yang dekat dengan kehidupan pelajar, baru lanjutkan ke mekanisme teknisnya secara ringkas.',
    enabled: false,
    builtIn: true,
  },
  {
    id: 'skill_exam_coach',
    name: 'Pelatih Ujian & Latihan Aktif',
    description: 'Menutup penjelasan materi penting dengan 1–2 pertanyaan cek pemahaman singkat.',
    instruction:
      'Di akhir penjelasan topik baru, berikan 1 pertanyaan cek pemahaman singkat yang mendorong pengguna berpikir aktif (active recall).',
    enabled: false,
    builtIn: true,
  },
];

export function buildActiveSkillsPrompt(skills = []) {
  const active = (Array.isArray(skills) ? skills : []).filter((s) => s && s.enabled && s.instruction);
  if (!active.length) return '';
  const lines = active.map((s) => `- **${s.name}**: ${s.instruction}`).join('\n');
  return `\n\n[ACTIVE NORTH AGENT SKILLS — IKUTI PANDUAN SKILL AKTIF BERIKUT]\n${lines}`;
}

async function wikipediaFallbackSearch(query, maxResults = 5) {
  const langs = ['id', 'en'];
  const collected = [];
  for (const l of langs) {
    if (collected.length >= maxResults) break;
    try {
      const url = `https://${l}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        query
      )}&srlimit=${maxResults}&format=json&origin=*`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const hits = data?.query?.search || [];
      for (const h of hits) {
        if (collected.length >= maxResults) break;
        const snippet = String(h.snippet || '').replace(/<[^>]+>/g, '').trim();
        collected.push({
          title: h.title,
          url: `https://${l}.wikipedia.org/wiki/${encodeURIComponent(String(h.title || '').replace(/ /g, '_'))}`,
          snippet,
          source: `${l}.wikipedia.org`,
        });
      }
    } catch {
      // ignore
    }
  }
  return collected;
}

export async function runWebSearch(query, maxResults = 6) {
  const cleanQ = String(query || '').trim();
  if (!cleanQ) return [];
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      const res = await invoke('agent_web_search', { query: cleanQ, maxResults });
      if (Array.isArray(res) && res.length > 0) return res;
    } catch {
      // fall back to wikipedia
    }
  }
  return wikipediaFallbackSearch(cleanQ, maxResults);
}

export async function runFetchPage(url) {
  const invoke = getTauriInvoke();
  if (!invoke || !url) return '';
  try {
    const text = await invoke('agent_fetch_page', { url });
    return String(text || '').trim();
  } catch {
    return '';
  }
}

function buildDeepSubQueries(userQuery) {
  const base = String(userQuery || '').trim();
  const short = base.length > 90 ? base.slice(0, 90) : base;
  return [
    short,
    `${short} penjelasan ilmiah terbaru`,
    `${short} contoh penerapan studi kasus`,
  ];
}

/**
 * Runs Web Search (1-pass) or Deep Search (multi-query + full-page reading)
 * and emits live Agent Activity Trail updates via onStep(steps).
 */
export async function runAgenticResearch({ query, mode = 'web', onStep }) {
  const steps = [];
  const pushStep = (label, status = 'running') => {
    const entry = { id: `${Date.now()}_${steps.length}`, label, status };
    steps.push(entry);
    onStep?.([...steps]);
    return entry;
  };
  const finishStep = (entry, labelOverride) => {
    entry.status = 'done';
    if (labelOverride) entry.label = labelOverride;
    onStep?.([...steps]);
  };

  const allResults = [];
  const seenUrls = new Set();

  if (mode === 'deep') {
    const subQueries = buildDeepSubQueries(query);
    const s1 = pushStep(`Merancang ${subQueries.length} sudut pencarian Deep Search…`, 'running');
    const batches = await Promise.all(subQueries.map((q) => runWebSearch(q, 4)));
    batches.flat().forEach((item) => {
      if (item?.url && !seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        allResults.push(item);
      }
    });
    finishStep(s1, `Menemukan ${allResults.length} sumber web relevan`);

    // Read top 3 pages in full
    const topToRead = allResults.slice(0, 3);
    const readPages = [];
    if (topToRead.length > 0) {
      const s2 = pushStep(`Membaca isi lengkap ${topToRead.length} sumber utama…`, 'running');
      const contents = await Promise.all(
        topToRead.map(async (item) => {
          const body = await runFetchPage(item.url);
          return { ...item, fullText: body };
        })
      );
      contents.forEach((c) => {
        if (c.fullText && c.fullText.length > 120) readPages.push(c);
      });
      finishStep(s2, `Berhasil membaca ${readPages.length} halaman penuh`);
    }

    const s3 = pushStep('Mensintesis temuan & menyiapkan sitasi…', 'running');
    const sources = allResults.slice(0, 8);
    const contextParts = sources.map((r, idx) => {
      const full = readPages.find((p) => p.url === r.url)?.fullText;
      const bodySection = full
        ? `\nCuplikan Isi Halaman:\n${full.slice(0, 2600)}`
        : `\nRingkasan: ${r.snippet || '-'}`;
      return `[${idx + 1}] ${r.title}\nURL: ${r.url}${bodySection}`;
    });
    finishStep(s3, 'Riset mendalam siap disintesis');

    return {
      mode: 'deep',
      steps: [...steps],
      sources,
      researchContext: contextParts.length
        ? `\n\n[HASIL DEEP SEARCH LIVE — GUNAKAN DATA TERVERIFIKASI INI & CANTUMKAN SITASI [1], [2], dst.]\n${contextParts.join('\n\n')}`
        : '',
    };
  }

  // Standard Web Search
  const s1 = pushStep(`Mencari di web: "${query.slice(0, 48)}${query.length > 48 ? '…' : ''}"`, 'running');
  const results = await runWebSearch(query, 6);
  results.forEach((item) => {
    if (item?.url && !seenUrls.has(item.url)) {
      seenUrls.add(item.url);
      allResults.push(item);
    }
  });
  finishStep(s1, `Menemukan ${allResults.length} hasil web terbaru`);

  const sources = allResults.slice(0, 6);
  const contextParts = sources.map(
    (r, idx) => `[${idx + 1}] ${r.title}\nURL: ${r.url}\nRingkasan: ${r.snippet || '-'}`
  );

  return {
    mode: 'web',
    steps: [...steps],
    sources,
    researchContext: contextParts.length
      ? `\n\n[HASIL WEB SEARCH LIVE — GUNAKAN FAKTA TERBARU INI & CANTUMKAN SITASI [1], [2], dst.]\n${contextParts.join('\n\n')}`
      : '',
  };
}

export function detectSkillCreationIntent(text) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const re = /^(?:tolong\s+)?(?:buat|buatkan|bikin|bikinkan|tambah|tambahkan|create|add|make)\s+(?:kan\s+)?(?:skill|keahlian|agen)\b[:\-\s]*(.+)$/i;
  const m = clean.match(re);
  return m ? m[1].trim() : null;
}

/**
 * Generates a structured NORTH Agent Skill from a short natural-language description.
 * Uses the active AI provider if available, or creates a crisp deterministic skill immediately.
 */
export async function autoCreateSkillFromPrompt(goalText, callAI) {
  const cleanGoal = String(goalText || '').trim();
  const fallback = {
    id: `skill_${Date.now()}`,
    name: cleanGoal.slice(0, 36).replace(/^./, (c) => c.toUpperCase()),
    description: `Skill otomatis untuk: ${cleanGoal}`,
    instruction: `Bantu pengguna secara sistematis dan terstruktur untuk tugas berikut: ${cleanGoal}. Berikan penjelasan jelas, contoh nyata, dan langkah praktis.`,
    enabled: true,
    builtIn: false,
    createdAt: Date.now(),
  };

  if (typeof callAI !== 'function') return fallback;

  try {
    const prompt = `Buat definisi NORTH Agent Skill dalam format JSON murni (tanpa markdown fence) untuk permintaan pengguna: "${cleanGoal}".
Format wajib:
{"name": "Nama singkat 2-5 kata", "description": "Deskripsi 1 kalimat", "instruction": "Instruksi sistem konkret 2-4 kalimat agar AI bertindak sangat efektif untuk skill ini."}`;
    const raw = await callAI(prompt);
    const jsonMatch = String(raw || '').match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.name && parsed?.instruction) {
        return {
          id: `skill_${Date.now()}`,
          name: String(parsed.name).trim().slice(0, 48),
          description: String(parsed.description || fallback.description).trim().slice(0, 140),
          instruction: String(parsed.instruction).trim().slice(0, 600),
          enabled: true,
          builtIn: false,
          createdAt: Date.now(),
        };
      }
    }
  } catch {
    // Use clean fallback
  }
  return fallback;
}
