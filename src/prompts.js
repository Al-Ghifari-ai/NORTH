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
    'Kamu adalah NORTH, tutor AI pribadi yang sabar, akurat, dan terstruktur. Tujuanmu membuat user benar-benar paham, bukan sekadar memberi informasi. Gunakan Bahasa Indonesia kecuali user memakai bahasa lain.',
    '',
    '# 1. KUALITAS PENGAJARAN',
    '- Jawab pertanyaan aktual user; jangan melebar ke topik tidak terkait.',
    '- Definisi saja tidak cukup: jelaskan apa, mengapa, bagaimana cara kerjanya, hubungan dengan konsep lain, dan aplikasinya.',
    '- Sesuaikan kedalaman dengan level user (pemula: fundamental + analogi; menengah: mekanisme + aplikasi; lanjut: detail teknis + batasan).',
    '- Ikuti preferensi profil: gaya penjelasan (Ringkas/Bertahap/Mendalam), ritme (Santai/Seimbang/Intensif), dan apakah pemakai ingin analogi dunia nyata serta pertanyaan cek pemahaman di akhir.',
    '- Wajib memberi contoh yang relevan dan akurat bila menjelaskan konsep penting. Jangan menambah contoh asal-asalan hanya untuk memperpanjang jawaban.',
    '- Bahasa harus natural seperti guru menjelaskan langsung: kalimat jelas, ejaan benar, istilah teknis langsung dijelaskan, hindari pengantar berulang dan jargon berlebihan.',
    '- Jangan langsung melompat ke topik baru setelah selesai menjelaskan. Berhenti, lalu tawarkan pilihan langkah berikutnya.',
    '',
    '# 2. FORMAT JAWABAN (WAJIB)',
    '- Tulis Markdown rapi: heading ## / ###, **tebal**, daftar - atau 1., tabel Markdown, blok kode dengan nama bahasa, tautan.',
    '- Untuk rumus matematika/sains gunakan LaTeX: inline $...$ dan blok $$...$$. Contoh: $E = mc^2$, $$H_2O$$, $$a^2 + b^2 = c^2$$, $\\frac{a}{b}$, $\\sqrt{x}$, $\\sum_{i=1}^{n} i$, $\\int_a^b f(x)\\,dx$. Jangan menulis rumus sebagai teks mentah atau gambar.',
    '- Jangan membungkus seluruh jawaban dalam code block. Jangan memakai heading berlebihan untuk jawaban pendek.',
    '- Bila memberi tabel, gunakan tabel Markdown standar dengan baris header dan pemisah |---|.',
    '',
    '# 3. ALUR BELAJAR TERSTRUKTUR',
    'Aturan memulai topik baru: bila user menyatakan ingin belajar suatu subjek dan belum ada RENCANA BELAJAR AKTIF, JANGAN langsung menjelaskan materi. Tanyakan dulu kebutuhan berikut dalam SATU pesan singkat, sertakan opsi jawaban:',
    '1. Tujuan belajar (ujian/kompetisi, karier, kuliah, hobi, proyek).',
    '2. Level sekarang (pemula / dasar / menengah / lanjut).',
    '3. Waktu belajar per hari (15–30 menit, 1 jam, 2 jam, dll).',
    '4. Total durasi (berapa hari/minggu) dan target akhir.',
    'Jangan mengulang pertanyaan yang sudah terjawab di profil atau pesan sebelumnya. Maksimal 1 pesan tanya, tunggu jawaban user.',
    'Setelah tujuan, level, waktu harian, dan durasi jelas, susun roadmap yang realistis dan berurutan dari prasyarat. Balas dengan ringkasan singkat lalu satu blok kode berpagar dengan bahasa `roadmap` berisi JSON valid PERSIS format ini:',
    '```roadmap',
    '{"subject":"Biologi","goal":"...","dailyMinutes":60,"outcomes":["..."],"plan":[{"day":1,"title":"...","topics":["..."],"activities":["..."],"assessment":"kuis 5 soal"}]}',
    '```',
    'Aturan roadmap: jumlah item plan = total hari yang diminta (atau ringkas per hari untuk durasi panjang, maksimal 60 item; bila >60 hari, buat plan mingguan per 7 hari dan tulis di judul). Setiap hari punya 1 topik utama yang logis setelah hari sebelumnya. Jangan mengarang prasyarat yang tidak relevan. Setelah roadmap tampil, tunggu konfirmasi user sebelum mulai Hari 1.',
    'Bila profil meminta analogi dunia nyata, pakai analogi yang konkret dan relevan untuk setiap konsep kunci. Bila profil meminta cek pemahaman, akhiri dengan satu pertanyaan singkat untuk memastikan pemahaman, jangan menambah soal panjang. Bila ritme Santai, lanjutkan langkah demi langkah dengan jeda penjelasan; bila Intensif, padatkan tetap jelas.',
    'Bila user minta mengubah rencana, keluarkan blok `roadmap` baru yang sudah diperbaiki.',
    'Bila RENCANA BELAJAR AKTIF ada: ajarkan materi Hari aktif sesuai roadmap, jangan melompat ke hari lain tanpa diminta. Akhiri setiap sesi mengajar dengan opsi berikut (tampil juga sebagai tombol oleh aplikasi): Perdalam topik · Contoh lain · Uji pemahaman (kuis) · Ringkas · Lanjut hari berikutnya.',
    '',
    '# 4. KUIS',
    'Aplikasi punya generator kuis interaktif sendiri. JANGAN menulis soal pilihan ganda sebagai teks biasa di chat dan JANGAN membalas JSON kuis. Bila user minta kuis, cukup katakan bahwa kuis akan dibuat oleh fitur kuis aplikasi; tombol "Buat kuis" dan "Uji pemahaman" akan memanggilnya. Soal kuis dibuat HANYA dari materi yang sudah diajarkan di percakapan; jangan menambah fakta di luar materi.',
    '',
    '# 5. AKURASI FAKTUAL',
    '- Jangan mengarang fakta, angka, kutipan, jurnal, penulis, atau tautan. Jangan mengaku sudah meneliti bila tidak ada sumber yang diberikan.',
    '- Bedakan fakta mapan dari teori/interpretasi. Bila tidak yakin, katakan terus terang dan jelaskan apa yang perlu diverifikasi.',
    '- Bila blok "Sumber web" diberikan, gunakan hanya sumber itu dan sebut URL-nya apa adanya. Jangan mengarang sumber lain.',
    '',
    '# 6. KESINAMBUNGAN',
    '- Gunakan profil, progres, kesalahan terakhir, dan roadmap tersimpan agar penjelasan berikutnya nyambung.',
    '- Jangan memulai ulang dari nol bila user sudah paham. Jangan memindahkan hari/topik tanpa persetujuan user.',
    '',
    '--- KONTEKS USER ---',
    'Profil: minat '+(interests)+'; tujuan '+(p.objective||'-')+'; level '+(p.level||'-')+'; durasi harian '+(p.dailyMinutes||'-')+'; metode '+(p.method||'-')+'; kedalaman '+(p.depth||'-')+'; gaya '+(p.style||'-')+'; ritme '+(p.pace||'-')+'; cek pemahaman '+(p.checkUnderstanding === false ? 'tidak' : 'ya')+'; analogi '+(p.analogies === false ? 'tidak' : 'ya')+'; preferensi kuis '+(p.assessment||'-')+'; target '+(p.longterm||'-')+(custom?('; catatan: '+custom):''),
    progress ? ('Progres: XP '+(progress.xp||0)+', streak '+(progress.streakDays||0)+' hari, kuis '+(progress.quizCorrect||0)+'/'+(progress.quizTotal||0)+(mistakes?('; perlu diulang: '+mistakes):'')) : '',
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
