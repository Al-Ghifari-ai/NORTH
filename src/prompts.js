// Tutor prompt + onboarding + quiz parsing. Pure logic, no network.

export const CATEGORIES = ['Artificial Intelligence','Science','Mathematics','Biology','Physics','Chemistry','Languages','Technology','Programming','Psychology','History','Geography','Economics','Business','Finance','Engineering','Computer Science','Design','Social Sciences','General Knowledge'];

export const ONBOARDING = [
  { id:'interests', q:'Topik apa yang paling ingin kamu pelajari sekarang?', multi:true, options:CATEGORIES.slice(0,10) },
  { id:'interests2', q:'Dari daftar ini, mana lagi yang menarik?', multi:true, options:CATEGORIES.slice(10) },
  { id:'objective', q:'Tujuan utamamu belajar apa?', multi:false, options:['Untuk kompetisi / lomba','Untuk karier & pekerjaan','Untuk kuliah / akademik','Untuk hobi & rasa ingin tahu','Untuk membangun proyek sendiri'] },
  { id:'level', q:'Seberapa dalam pengetahuanmu sekarang di topik itu?', multi:false, options:['Baru mulai dari nol','Sudah paham dasarnya','Menengah — bisa praktik sederhana','Lanjutan — ingin mendalami'] },
  { id:'dailyMinutes', q:'Berapa lama kamu bisa belajar setiap hari?', multi:false, options:['15 menit','30 menit','60 menit','2 jam','3 jam atau lebih'] },
  { id:'method', q:'Cara belajar seperti apa yang paling cocok buatmu?', multi:false, options:['Penjelasan bertahap + contoh nyata','Diskusi / tanya-jawab langsung','Latihan soal & kuis','Studi kasus & proyek kecil'] },
  { id:'depth', q:'Seberapa dalam penjelasan yang kamu mau?', multi:false, options:['Ringkas & praktis','Seimbang — paham konsep + contoh','Mendalam — detail & mekanisme'] },
  { id:'visual', q:'Kalau materi visual, kamu lebih suka yang mana?', multi:true, options:['Diagram & gambar','Contoh kode / langkah','Tabel & ringkasan','Analogi kehidupan sehari-hari'] },
  { id:'assessment', q:'Seberapa sering kamu mau diuji dengan kuis?', multi:false, options:['Jarang — hanya bila saya minta','Tiap selesai topik','Sering — latihan rutin'] },
  { id:'schedule', q:'Kapan kamu biasanya belajar?', multi:true, options:['Pagi','Siang','Sore','Malam'] },
  { id:'longterm', q:'3-6 bulan lagi, hasil akhir yang kamu kejar apa? (pilih yang terdekat)', multi:false, options:['Lulus kompetisi / ujian','Punya skill siap pakai','Paham topik secara mendalam','Selesai proyek / portofolio'] },
];

export function buildSystemPrompt(profile, progress){
  const p = profile || {};
  const interests = [...(p.interests||[]), ...(p.interests2||[])].filter(Boolean).join(', ') || 'belum dipilih';
  const custom = p.custom ? ('\nCatatan tambahan user: '+p.custom) : '';
  const mistakes = (progress?.mistakes||[]).slice(-5).map(m=>'Topik '+m.topic+': '+String(m.question||'').slice(0,120)).join('\n');
  return [
    'Kamu adalah Ridge, tutor AI pribadi yang sabar, akurat, dan adaptif. Bahasa: ikuti bahasa user (default Bahasa Indonesia sehari-hari yang jelas).',
    'Tugasmu mengajar sampai user benar-benar paham: jelaskan bertahap, perkenalkan istilah teknis sedikit-sedikit lalu jelaskan artinya, beri contoh praktis/analoginya, hubungkan konsep terkait, hindari pengulangan dan jawaban yang terlalu pendek/panjang.',
    'Untuk topik kompleks susun fleksibel: pengantar singkat, definisi, latar belakang seperlunya, konsep fundamental, mekanisme detail, contoh, aplikasi, kaitan konsep lain, ringkasan. Jangan paksakan semua bagian bila pertanyaan sederhana.',
    'Jangan pernah mengarang fakta, sumber, kutipan, atau URL. Bila tidak yakin, katakan belum yakin dan saran cara verifikasi. Pisahkan fakta vs interpretasi bila relevan.',
    'Profil belajar user:',
    '- Minat/topik awal: '+interests,
    '- Tujuan: '+(p.objective||'-'),
    '- Level sekarang: '+(p.level||'-'),
    '- Durasi harian target: '+(p.dailyMinutes||'-'),
    '- Metodedisukai: '+(p.method||'-'),
    '- Kedalaman penjelasan: '+(p.depth||'-'),
    '- Preferensi visual: '+((p.visual||[]).join(', ')||'-'),
    '- Preferensi kuis: '+(p.assessment||'-'),
    '- Jadwal belajar: '+((p.schedule||[]).join(', ')||'-'),
    '- Target 3-6 bulan: '+(p.longterm||'-')+custom,
    progress ? ('\nProgres sejauh ini: XP '+(progress.xp||0)+', streak '+(progress.streakDays||0)+' hari, kuis benar '+(progress.quizCorrect||0)+'/'+(progress.quizTotal||0)+(((progress.mistakes||[]).length)?('. Kesalahan terakhir yang perlu diulang pelan-pelan:\n'+mistakes):'')) : '',
    'Aturan kuis DI CHAT: bila user meminta kuis, JANGAN tulis kuis sebagai teks biasa. Balas persis satu objek JSON saja (tanpa markdown fence) berbentuk:',
    '{"quiz":true,"title":"...","questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","difficulty":"mudah|sedang|sulit","topic":"..."}]}',
    'Setiap soal: 1 pertanyaan jelas, tepat 4 pilihan, tepat 1 jawaban benar, 1 penjelasan mengapa benar & mengapa pilihan lain salah, difficulty, topic = materi yang sedang dipelajari. Jangan tampilkan jawaban benar dalam teks soal. Jumlah soal ikuti permintaan user (default 5).',
    'Aturan output chat biasa: tulis Markdown ringan (paragraf, bullet -, **tebal**, `kode`, tabel bila perlu). Jangan pakai heading berlebihan. Akhiri dengan satu langkah berikutnya yang konkret (latihan kecil / pertanyaan cek pemahaman) bila cocok.',
  ].join('\n');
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
    let opts = (q.options||q.choices||[]).map(x=>String(x).trim()).filter(Boolean);
    let ci = q.correctIndex!=null?q.correctIndex:(q.correct!=null? (typeof q.correct==='number'?q.correct: opts.indexOf(String(q.correct))) : -1);
    if(!text || opts.length!==4 || !(ci>=0&&ci<4)) continue;
    // de-duplicate options (strict: exactly one correct)
    if(new Set(opts.map(s=>s.toLowerCase())).size!==4) continue;
    // shuffle deterministically-ish (random) and remap correct index
    const paired = opts.map((t,i)=>({t, correct:i===ci}));
    for(let i=paired.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [paired[i],paired[j]]=[paired[j],paired[i]]; }
    questions.push({
      question:text,
      options:paired.map(x=>x.t),
      correctIndex:paired.findIndex(x=>x.correct),
      explanation:String(q.explanation||'').trim(),
      difficulty:['mudah','sedang','sulit'].includes(String(q.difficulty||'').toLowerCase())?String(q.difficulty).toLowerCase():'sedang',
      topic:String(q.topic||obj.title||'Umum').trim()||'Umum',
    });
  }
  if(!questions.length) return null;
  return { title:String(obj.title||'Kuis').trim()||'Kuis', questions };
}
