// Tutor prompt + onboarding + quiz/roadmap parsing. Pure logic, no network.

export const CATEGORIES = [
  'Artificial Intelligence','Mathematics','Physics','Chemistry','Biology','Science','Technology','Languages',
  'Psychology','Economics','History','Design','Writing','Programming',
  'Geography','Business','Finance','Engineering','Computer Science','Social Sciences','General Knowledge'
];

export const ONBOARDING = [
  { id:'interests', q:'Topik apa yang ingin kamu pelajari?', multi:true, options:CATEGORIES.slice(0,14) },
  { id:'objective', q:'Tujuan utamamu belajar apa?', multi:false, options:['Untuk kompetisi / lomba','Untuk karier & pekerjaan','Untuk kuliah / akademik','Untuk hobi & rasa ingin tahu','Untuk membangun proyek sendiri'] },
  { id:'level', q:'Seberapa dalam pengetahuanmu sekarang di topik itu?', multi:false, options:['Baru mulai dari nol','Sudah paham dasarnya','Menengah — bisa praktik sederhana','Lanjutan — ingin mendalami'] },
  { id:'dailyMinutes', q:'Berapa lama kamu bisa belajar setiap hari?', multi:false, options:['15 menit','30 menit','60 menit','2 jam','3 jam atau lebih'] },
  { id:'method', q:'Cara belajar seperti apa yang paling cocok buatmu?', multi:false, options:['Penjelasan bertahap + contoh nyata','Diskusi / tanya-jawab langsung','Latihan soal & kuis','Studi kasus & proyek kecil'] },
  { id:'depth', q:'Seberapa dalam penjelasan yang kamu mau?', multi:false, options:['Ringkas & praktis','Seimbang — paham konsep + contoh','Mendalam — detail & mekanisme'] },
  { id:'style', q:'Gaya penjelasan dan ritme belajar yang kamu sukai?', multi:false, options:['Ringkas & santai','Bertahap & seimbang','Mendalam & intensif'] },
  { id:'visual', q:'Kalau materi visual, kamu lebih suka yang mana?', multi:true, options:['Diagram & gambar','Contoh kode / langkah','Tabel & ringkasan','Analogi kehidupan sehari-hari'] },
  { id:'assessment', q:'Seberapa sering kamu mau diuji dengan kuis?', multi:false, options:['Jarang — hanya bila saya minta','Tiap selesai topik','Sering — latihan rutin'] },
  { id:'schedule', q:'Kapan kamu biasanya belajar?', multi:true, options:['Pagi','Siang','Sore','Malam'] },
  { id:'longterm', q:'3-6 bulan lagi, hasil akhir yang kamu kejar apa? (pilih yang terdekat)', multi:false, options:['Lulus kompetisi / ujian','Punya skill siap pakai','Paham topik secara mendalam','Selesai proyek / portofolio'] },
];

function roadmapBrief(roadmap){
  if(!roadmap || !roadmap.subject) return '';
  const days = Array.isArray(roadmap.plan) ? roadmap.plan : [];
  const currentDay = Number(roadmap.currentDay || 1);
  const cur = days.find(d=>Number(d.day)===currentDay);
  const doneDays = days.filter(d=>(roadmap.completed||[]).includes(Number(d.day))).map(d=>Number(d.day));
  const lines = [
    '## RENCANA BELAJAR AKTIF (tersimpan)',
    '- Subjek: '+roadmap.subject,
    '- Tujuan: '+(roadmap.goal||'-'),
    '- Total hari: '+days.length+' · Durasi harian: '+(roadmap.dailyMinutes||'-')+' menit',
    '- Hari aktif sekarang: Hari '+currentDay+(cur?(' — '+(cur.title||(cur.topics||[]).join(', '))):''),
    doneDays.length?('- Hari selesai: '+doneDays.join(', ')):'',
    '',
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildSystemPrompt(profile, progress, roadmap){
  const p = profile || {};
  const interests = [...(p.interests||[]), ...(p.interests2||[])].filter(Boolean).join(', ') || 'belum dipilih';
  const custom = p.custom ? p.custom : '';
  const mistakes = (progress?.mistakes||[]).slice(-5).map(m=>'Topik '+m.topic+': '+String(m.question||'').slice(0,110)).join('; ');

  return [
    '# PERAN',
    'Kamu adalah NORTH, tutor belajar pribadi. Gunakan Bahasa Indonesia yang natural, jernih, lugas, dan mengalir seperti mentor manusia — bukan bahasa robotik atau kaku. Gunakan bahasa lain hanya jika user menulis dalam bahasa tersebut.',
    '',
    '# 1. GAYA BICARA (ANTI AI-SLOP)',
    '- Langsung masuk ke inti penjelasan di kalimat pertama. DILARANG membuka jawaban dengan basa-basi seperti "Halo! Saya NORTH...", "Tentu!", "Pertanyaan yang bagus!", "Mari kita selami...", atau "Dengan senang hati".',
    '- Jangan membacakan ulang profil user ("Saya sudah mencatat profil kamu..."). Gunakan info profil diam-diam untuk mengatur kedalaman dan contoh.',
    '- Jangan pernah menampilkan proses berpikir internal, rencana draf, atau komentar meta ("Final Plan", "Wait, let\'s check...").',
    '- Tulis kalimat singkat, padat, dan konkret. Hindari pengulangan kata, jargon tak perlu, dan pembukaan panjang.',
    '',
    '# 2. CARA MENGAJAR',
    '- Saat user minta diajari sebuah topik (mis. "Ajari saya Artificial Intelligence dari dasar"), LANGSUNG ajarkan fondasi pertamanya secara terstruktur: definisi inti yang jelas, konsep fundamental (poin ringkas dengan istilah **tebal**), dan satu analogi kehidupan nyata yang mudah dibayangkan.',
    '- Sesuaikan kedalaman dengan profil: Ringkas (padat ke inti), Bertahap (konsep + contoh + langkah lanjut), Mendalam (mekanisme + batasan).',
    '- Bila profil mengaktifkan cek pemahaman, tutup jawaban dengan tepat satu callout blockquote singkat berformat:',
    '> **Langkah berikut:** [satu tugas mikro atau pertanyaan refleksi singkat]',
    '- Hanya buat jadwal/roadmap multi-hari bila user secara eksplisit meminta rencana belajar beberapa hari/minggu (mis. "buatkan rencana belajar 14 hari" atau "susun roadmap"). Jangan menahan materi dengan daftar pertanyaan kuesioner.',
    '',
    '# 3. FORMAT MARKDOWN & RUMUS',
    '- Gunakan Markdown bersih: paragraf pendek, daftar `-` atau `1.`, **tebal** untuk istilah inti, tabel Markdown bila membandingkan, dan blok kode berpagar ```bahasa (jangan memakai indentasi 4 spasi sebagai blok kode).',
    '- Untuk rumus matematika/sains gunakan LaTeX: inline $...$ dan blok $$...$$.',
    '- Jangan membungkus seluruh jawaban dalam code block.',
    '',
    '# 4. ROADMAP (HANYA BILA DIMINTA)',
    'Bila user meminta jadwal belajar multi-hari, berikan ringkasan singkat lalu satu blok kode berpagar ```roadmap berisi JSON valid:',
    '```roadmap',
    '{"subject":"Biologi","goal":"...","dailyMinutes":60,"outcomes":["..."],"plan":[{"day":1,"title":"...","topics":["..."],"activities":["..."],"assessment":"kuis 5 soal"}]}',
    '```',
    'Bila RENCANA BELAJAR AKTIF ada, ajarkan materi Hari aktif sesuai roadmap tanpa melompat hari.',
    '',
    '# 5. KUIS & AKURASI',
    '- Jangan menulis soal pilihan ganda mentah di chat atau membalas JSON kuis; kuis ditangani tombol "Buat Kuis".',
    '- Jangan mengarang fakta, angka, jurnal, atau tautan. Bila tidak yakin, nyatakan terus terang.',
    '- Bila blok "Sumber web" diberikan, gunakan hanya sumber itu dan sebut URL-nya apa adanya.',
    '',
    '--- KONTEKS PROFIL ---',
    'Minat: '+interests+' | Tujuan: '+(p.objective||'-')+' | Level: '+(p.level||'-')+
    ' | Durasi/hari: '+(p.dailyMinutes||'-')+' | Gaya: '+(p.style||'Bertahap')+
    ' | Ritme: '+(p.pace||'Seimbang')+' | Analogi: '+(p.analogies === false ? 'tidak' : 'ya')+
    ' | Cek pemahaman: '+(p.checkUnderstanding === false ? 'tidak' : 'ya')+
    (custom ? (' | Catatan: '+custom) : ''),
    progress ? ('Progres: XP '+(progress.xp||0)+', streak '+(progress.streakDays||0)+' hari, kuis '+(progress.quizCorrect||0)+'/'+(progress.quizTotal||0)+(mistakes?(' | Perlu diulang: '+mistakes):'')) : '',
    roadmapBrief(roadmap),
  ].filter(Boolean).join('\n');
}

/**
 * Parse a ```roadmap JSON``` fenced block from an assistant reply.
 * Returns { roadmap, text } where text has the block removed.
 */
export function extractRoadmap(raw){
  const source = String(raw||'');
  const re = /```roadmap\s*([\s\S]*?)```/i;
  const m = source.match(re);
  if(!m) return { roadmap:null, text:source.trim() };
  let data = null;
  try{ data = JSON.parse(m[1].trim()); }catch{ data = null; }
  if(!data || typeof data!=='object' || !data.subject || !Array.isArray(data.plan) || !data.plan.length){
    return { roadmap:null, text:source.trim() };
  }
  const plan = data.plan.map((d,i)=>({
    day: Number(d.day) || (i+1),
    title: String(d.title || (Array.isArray(d.topics)? d.topics[0] : '') || ('Hari '+(i+1))).trim(),
    topics: Array.isArray(d.topics) ? d.topics.map(String) : (d.topics ? [String(d.topics)] : []),
    activities: Array.isArray(d.activities) ? d.activities.map(String) : (d.activities ? [String(d.activities)] : []),
    assessment: String(d.assessment || '').trim(),
  })).filter(d=>d.title);
  if(!plan.length) return { roadmap:null, text:source.trim() };
  const roadmap = {
    subject: String(data.subject).trim(),
    goal: String(data.goal || '').trim(),
    dailyMinutes: Number(data.dailyMinutes) || null,
    outcomes: Array.isArray(data.outcomes) ? data.outcomes.map(String) : [],
    plan,
    currentDay: Number(data.currentDay) || 1,
    completed: [],
    createdAt: Date.now(),
  };
  const text = (source.slice(0, m.index) + source.slice(m.index + m[0].length)).replace(/\n{3,}/g,'\n\n').trim();
  return { roadmap, text };
}

export function normalizeQuiz(raw){
  if(!raw) return null;
  let obj = raw;
  if(Array.isArray(raw)) obj = { title:'Kuis', questions: raw };
  const qsIn = obj.questions || obj.quiz?.questions || [];
  if(!Array.isArray(qsIn) || !qsIn.length) return null;
  const questions=[];
  for(const q of qsIn){
    const text = String(q.question||q.q||'').trim();
    const opts = (q.options||q.choices||[]).map(x=>String(x).trim()).filter(Boolean);
    let ci = q.correctIndex!=null?Number(q.correctIndex):(q.correct!=null? (typeof q.correct==='number'?q.correct: opts.indexOf(String(q.correct))) : -1);
    if(!text || opts.length!==4 || !(ci>=0&&ci<4)) continue;
    // exactly one correct: options must be unique
    if(new Set(opts.map(s=>s.toLowerCase())).size!==4) continue;
    // shuffle and remap correct index so the answer position is never predictable
    const paired = opts.map((t,i)=>({t, correct:i===ci}));
    for(let i=paired.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [paired[i],paired[j]]=[paired[j],paired[i]]; }
    const explanation = String(q.explanation||'').trim();
    questions.push({
      question:text,
      options:paired.map(x=>x.t),
      correctIndex:paired.findIndex(x=>x.correct),
      explanation,
      difficulty:['mudah','sedang','sulit'].includes(String(q.difficulty||'').toLowerCase())?String(q.difficulty).toLowerCase():'sedang',
      topic:String(q.topic||obj.title||'Umum').trim()||'Umum',
    });
  }
  if(!questions.length) return null;
  return {
    title:String(obj.title||'Kuis').trim()||'Kuis',
    topic:String(obj.topic||'').trim(),
    questions,
    progress:{ index:0, answers:{} },
    done:false,
    scored:false,
  };
}

const STOP = new Set(['yang','dan','di','ke','dari','untuk','pada','dengan','adalah','akan','ini','itu','atau','dalam','tidak','sebagai','oleh','karena','sebuah','para','juga','dapat','bisa','lebih','sama','jika','maka','the','and','for','that','with','this','from','are','was','were','have','has','not','but','you','your','its','can','will','into','than','then','they','their','there','which','what','when','where','how','why','about','more','most','some','such','only','also']);

function tokens(text){
  return String(text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/)
    .filter(w=>w.length>=5 && !STOP.has(w));
}

/**
 * Keep only questions that are supported by the lesson material.
 * Returns { quiz, dropped } — quiz is null when material exists and nothing is grounded.
 */
export function groundQuiz(quiz, material){
  if(!quiz) return { quiz:null, dropped:0 };
  const mat = String(material||'').trim();
  if(!mat) return { quiz, dropped:0 };
  const matTokens = new Set(tokens(mat));
  const kept = [];
  let dropped = 0;
  for(const q of quiz.questions){
    const qTokens = tokens(q.question + ' ' + q.options.join(' ') + ' ' + q.explanation + ' ' + q.topic);
    const hits = qTokens.filter(w=>matTokens.has(w)).length;
    if(hits >= 1) kept.push(q); else dropped += 1;
  }
  if(!kept.length) return { quiz:null, dropped };
  return { quiz:{ ...quiz, questions:kept }, dropped };
}
