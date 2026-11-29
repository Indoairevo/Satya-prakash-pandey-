export type ExamTrack = 'board' | 'competitive';

export type BoardId =
  | 'CBSE'
  | 'UP Board'
  | 'Bihar Board'
  | 'RBSE (Rajasthan)'
  | 'MP Board'
  | 'Maharashtra Board'
  | 'ICSE';

export type BoardClassId = 'Class 9' | 'Class 10' | 'Class 11' | 'Class 12';

export type StreamId = 'Science (PCM)' | 'Science (PCB)' | 'Commerce' | 'Arts / Humanities';

export type CompetitiveExamId =
  | 'NEET UG'
  | 'JEE Main'
  | 'NEET Foundation (Class 9–10)'
  | 'JEE Foundation (Class 9–10)'
  | 'CUET UG'
  | 'NDA';

export interface SubjectOption {
  value: string;
  labelEn: string;
  labelHi: string;
  code?: string;
}

export const BOARD_OPTIONS: { id: BoardId; labelEn: string; labelHi: string }[] = [
  { id: 'UP Board', labelEn: 'UP Board (UPMSP)', labelHi: 'यूपी बोर्ड (UPMSP)' },
  { id: 'CBSE', labelEn: 'CBSE (NCERT)', labelHi: 'CBSE (NCERT)' },
  { id: 'Bihar Board', labelEn: 'Bihar Board (BSEB)', labelHi: 'बिहार बोर्ड (BSEB)' },
  { id: 'RBSE (Rajasthan)', labelEn: 'RBSE (Rajasthan Board)', labelHi: 'राजस्थान बोर्ड (RBSE)' },
  { id: 'MP Board', labelEn: 'MP Board (MPBSE)', labelHi: 'एमपी बोर्ड (MPBSE)' },
  { id: 'Maharashtra Board', labelEn: 'Maharashtra Board (MSBSHSE)', labelHi: 'महाराष्ट्र बोर्ड' },
  { id: 'ICSE', labelEn: 'ICSE / ISC', labelHi: 'ICSE / ISC' },
];

export const BOARD_CLASSES: { id: BoardClassId; labelEn: string; labelHi: string; hasStream: boolean }[] = [
  { id: 'Class 9', labelEn: 'Class 9', labelHi: 'कक्षा 9', hasStream: false },
  { id: 'Class 10', labelEn: 'Class 10 (High School Board)', labelHi: 'कक्षा 10 (हाई स्कूल बोर्ड)', hasStream: false },
  { id: 'Class 11', labelEn: 'Class 11', labelHi: 'कक्षा 11', hasStream: true },
  { id: 'Class 12', labelEn: 'Class 12 (Intermediate Board)', labelHi: 'कक्षा 12 (इंटरमीडिएट बोर्ड)', hasStream: true },
];

export const STREAM_OPTIONS: { id: StreamId; labelEn: string; labelHi: string }[] = [
  { id: 'Science (PCM)', labelEn: 'Science — Maths (PCM)', labelHi: 'विज्ञान — गणित (PCM)' },
  { id: 'Science (PCB)', labelEn: 'Science — Biology (PCB)', labelHi: 'विज्ञान — जीव विज्ञान (PCB)' },
  { id: 'Commerce', labelEn: 'Commerce', labelHi: 'वाणिज्य (Commerce)' },
  { id: 'Arts / Humanities', labelEn: 'Arts / Humanities', labelHi: 'कला वर्ग (Arts / Humanities)' },
];

export const COMPETITIVE_EXAMS: {
  id: CompetitiveExamId;
  labelEn: string;
  labelHi: string;
  patternEn: string;
  patternHi: string;
  durationSeconds: number;
  totalMarks: number;
}[] = [
  {
    id: 'NEET UG',
    labelEn: 'NEET UG (Medical · NTA Pattern)',
    labelHi: 'NEET UG (मेडिकल · NTA पैटर्न)',
    patternEn: 'NCERT Class 11–12 Physics, Chemistry & Biology (+4 / -1 MCQ)',
    patternHi: 'NCERT कक्षा 11–12 भौतिकी, रसायन व जीव विज्ञान (+4 / -1 MCQ)',
    durationSeconds: 10800,
    totalMarks: 720,
  },
  {
    id: 'JEE Main',
    labelEn: 'JEE Main (Engineering · NTA Pattern)',
    labelHi: 'JEE Main (इंजीनियरिंग · NTA पैटर्न)',
    patternEn: 'NCERT Class 11–12 Physics, Chemistry & Mathematics (MCQ + Numerical)',
    patternHi: 'NCERT कक्षा 11–12 भौतिकी, रसायन व गणित (MCQ + आंकिक)',
    durationSeconds: 10800,
    totalMarks: 300,
  },
  {
    id: 'NEET Foundation (Class 9–10)',
    labelEn: 'NEET Foundation (Class 9–10)',
    labelHi: 'NEET फाउंडेशन (कक्षा 9–10)',
    patternEn: 'Early Medical Foundation — NCERT Science + Olympiad MCQs',
    patternHi: 'मेडिकल फाउंडेशन — NCERT विज्ञान व ओलंपियाड प्रश्न',
    durationSeconds: 5400,
    totalMarks: 240,
  },
  {
    id: 'JEE Foundation (Class 9–10)',
    labelEn: 'JEE Foundation (Class 9–10)',
    labelHi: 'JEE फाउंडेशन (कक्षा 9–10)',
    patternEn: 'Early Engineering Foundation — Maths, Physics & Chemistry',
    patternHi: 'इंजीनियरिंग फाउंडेशन — गणित, भौतिकी व रसायन',
    durationSeconds: 5400,
    totalMarks: 240,
  },
  {
    id: 'CUET UG',
    labelEn: 'CUET UG (Central Universities · NTA)',
    labelHi: 'CUET UG (केंद्रीय विश्वविद्यालय · NTA)',
    patternEn: 'Class 12 NCERT Domain Subjects + General Test',
    patternHi: 'कक्षा 12 NCERT डोमेन विषय + सामान्य परीक्षण',
    durationSeconds: 3600,
    totalMarks: 200,
  },
  {
    id: 'NDA',
    labelEn: 'NDA / NA (UPSC Pattern)',
    labelHi: 'NDA / NA (UPSC पैटर्न)',
    patternEn: 'Mathematics & General Ability Test (GAT)',
    patternHi: 'गणित एवं सामान्य योग्यता परीक्षण (GAT)',
    durationSeconds: 9000,
    totalMarks: 300,
  },
];

const CLASS_9_10_SUBJECTS: SubjectOption[] = [
  { value: 'Science', labelEn: 'Science (Physics, Chemistry & Biology)', labelHi: 'विज्ञान (भौतिकी, रसायन व जीव विज्ञान)' },
  { value: 'Mathematics', labelEn: 'Mathematics', labelHi: 'गणित (Mathematics)' },
  { value: 'Social Science', labelEn: 'Social Science (History, Geo, Civics, Eco)', labelHi: 'सामाजिक विज्ञान (इतिहास, भूगोल, नागरिक शास्त्र)' },
  { value: 'Hindi', labelEn: 'Hindi', labelHi: 'हिंदी (Hindi)' },
  { value: 'English', labelEn: 'English', labelHi: 'अंग्रेज़ी (English)' },
  { value: 'Computer Applications', labelEn: 'Computer Applications / IT', labelHi: 'कंप्यूटर / सूचना प्रौद्योगिकी' },
  { value: 'Sanskrit', labelEn: 'Sanskrit', labelHi: 'संस्कृत (Sanskrit)' },
];

const CLASS_11_12_BY_STREAM: Record<StreamId, SubjectOption[]> = {
  'Science (PCM)': [
    { value: 'Physics', labelEn: 'Physics', labelHi: 'भौतिक विज्ञान (Physics)' },
    { value: 'Chemistry', labelEn: 'Chemistry', labelHi: 'रसायन विज्ञान (Chemistry)' },
    { value: 'Mathematics', labelEn: 'Mathematics', labelHi: 'गणित (Mathematics)' },
    { value: 'English', labelEn: 'English Core', labelHi: 'अंग्रेज़ी (English)' },
    { value: 'Hindi', labelEn: 'Hindi (Samanya / Sahityik)', labelHi: 'सामान्य / साहित्यिक हिंदी' },
    { value: 'Computer Science', labelEn: 'Computer Science (Python / SQL)', labelHi: 'कंप्यूटर साइंस (Python / SQL)' },
  ],
  'Science (PCB)': [
    { value: 'Biology', labelEn: 'Biology', labelHi: 'जीव विज्ञान (Biology)' },
    { value: 'Physics', labelEn: 'Physics', labelHi: 'भौतिक विज्ञान (Physics)' },
    { value: 'Chemistry', labelEn: 'Chemistry', labelHi: 'रसायन विज्ञान (Chemistry)' },
    { value: 'English', labelEn: 'English Core', labelHi: 'अंग्रेज़ी (English)' },
    { value: 'Hindi', labelEn: 'Hindi (Samanya / Sahityik)', labelHi: 'सामान्य / साहित्यिक हिंदी' },
  ],
  Commerce: [
    { value: 'Accountancy', labelEn: 'Accountancy', labelHi: 'लेखाशास्त्र (Accountancy)' },
    { value: 'Business Studies', labelEn: 'Business Studies', labelHi: 'व्यवसाय अध्ययन (Business Studies)' },
    { value: 'Economics', labelEn: 'Economics', labelHi: 'अर्थशास्त्र (Economics)' },
    { value: 'Mathematics', labelEn: 'Applied / Core Mathematics', labelHi: 'गणित (Mathematics)' },
    { value: 'English', labelEn: 'English', labelHi: 'अंग्रेज़ी (English)' },
    { value: 'Hindi', labelEn: 'Hindi', labelHi: 'हिंदी (Hindi)' },
  ],
  'Arts / Humanities': [
    { value: 'History', labelEn: 'History', labelHi: 'इतिहास (History)' },
    { value: 'Geography', labelEn: 'Geography', labelHi: 'भूगोल (Geography)' },
    { value: 'Political Science', labelEn: 'Political Science / Civics', labelHi: 'राजनीति विज्ञान / नागरिक शास्त्र' },
    { value: 'Economics', labelEn: 'Economics', labelHi: 'अर्थशास्त्र (Economics)' },
    { value: 'Sociology', labelEn: 'Sociology', labelHi: 'समाजशास्त्र (Sociology)' },
    { value: 'Psychology', labelEn: 'Psychology', labelHi: 'मनोविज्ञान (Psychology)' },
    { value: 'Hindi', labelEn: 'Hindi Literature', labelHi: 'हिंदी साहित्य' },
    { value: 'English', labelEn: 'English', labelHi: 'अंग्रेज़ी (English)' },
  ],
};

const COMPETITIVE_SUBJECTS: Record<CompetitiveExamId, SubjectOption[]> = {
  'NEET UG': [
    { value: 'NEET Full Syllabus (PCB)', labelEn: 'Full Syllabus Mock (Physics + Chemistry + Biology)', labelHi: 'पूर्ण पाठ्यक्रम मॉक (भौतिकी + रसायन + जीव विज्ञान)' },
    { value: 'Biology', labelEn: 'Biology (Botany + Zoology — 90 Qs)', labelHi: 'जीव विज्ञान (वनस्पति + जंतु विज्ञान)' },
    { value: 'Physics', labelEn: 'Physics (NEET Level)', labelHi: 'भौतिक विज्ञान (NEET स्तर)' },
    { value: 'Chemistry', labelEn: 'Chemistry (Physical, Organic & Inorganic)', labelHi: 'रसायन विज्ञान (भौतिक, कार्बनिक व अकार्बनिक)' },
  ],
  'JEE Main': [
    { value: 'JEE Full Syllabus (PCM)', labelEn: 'Full Syllabus Mock (Physics + Chemistry + Maths)', labelHi: 'पूर्ण पाठ्यक्रम मॉक (भौतिकी + रसायन + गणित)' },
    { value: 'Physics', labelEn: 'Physics (JEE Main)', labelHi: 'भौतिक विज्ञान (JEE Main)' },
    { value: 'Chemistry', labelEn: 'Chemistry (JEE Main)', labelHi: 'रसायन विज्ञान (JEE Main)' },
    { value: 'Mathematics', labelEn: 'Mathematics (JEE Main)', labelHi: 'गणित (JEE Main)' },
  ],
  'NEET Foundation (Class 9–10)': [
    { value: 'Biology', labelEn: 'Foundation Biology (Class 9–10)', labelHi: 'फाउंडेशन जीव विज्ञान (कक्षा 9–10)' },
    { value: 'Physics', labelEn: 'Foundation Physics', labelHi: 'फाउंडेशन भौतिक विज्ञान' },
    { value: 'Chemistry', labelEn: 'Foundation Chemistry', labelHi: 'फाउंडेशन रसायन विज्ञान' },
    { value: 'Science', labelEn: 'Combined Science Mock', labelHi: 'संयुक्त विज्ञान मॉक टेस्ट' },
  ],
  'JEE Foundation (Class 9–10)': [
    { value: 'Mathematics', labelEn: 'Foundation Mathematics', labelHi: 'फाउंडेशन गणित' },
    { value: 'Physics', labelEn: 'Foundation Physics', labelHi: 'फाउंडेशन भौतिक विज्ञान' },
    { value: 'Chemistry', labelEn: 'Foundation Chemistry', labelHi: 'फाउंडेशन रसायन विज्ञान' },
    { value: 'Reasoning', labelEn: 'Mental Ability & Reasoning', labelHi: 'मानसिक योग्यता एवं तर्कशक्ति' },
  ],
  'CUET UG': [
    { value: 'General Test', labelEn: 'General Test (Quant + Reasoning + GK)', labelHi: 'सामान्य परीक्षण (General Test)' },
    { value: 'Physics', labelEn: 'Physics (NCERT Class 12)', labelHi: 'भौतिक विज्ञान (NCERT कक्षा 12)' },
    { value: 'Chemistry', labelEn: 'Chemistry (NCERT Class 12)', labelHi: 'रसायन विज्ञान (NCERT कक्षा 12)' },
    { value: 'Mathematics', labelEn: 'Mathematics (NCERT Class 12)', labelHi: 'गणित (NCERT कक्षा 12)' },
    { value: 'Biology', labelEn: 'Biology (NCERT Class 12)', labelHi: 'जीव विज्ञान (NCERT कक्षा 12)' },
    { value: 'Economics', labelEn: 'Economics (NCERT Class 12)', labelHi: 'अर्थशास्त्र (NCERT कक्षा 12)' },
    { value: 'History', labelEn: 'History (NCERT Class 12)', labelHi: 'इतिहास (NCERT कक्षा 12)' },
    { value: 'Political Science', labelEn: 'Political Science (NCERT Class 12)', labelHi: 'राजनीति विज्ञान (NCERT कक्षा 12)' },
    { value: 'English', labelEn: 'English Language', labelHi: 'अंग्रेज़ी भाषा' },
    { value: 'Hindi', labelEn: 'Hindi Language', labelHi: 'हिंदी भाषा' },
  ],
  NDA: [
    { value: 'Mathematics', labelEn: 'NDA Mathematics (Paper I)', labelHi: 'NDA गणित (पेपर I)' },
    { value: 'General Ability Test', labelEn: 'General Ability Test — English + Science + GK (Paper II)', labelHi: 'सामान्य योग्यता परीक्षण — GAT (पेपर II)' },
  ],
};

export function getSubjectsForBoardClass(
  classId: BoardClassId,
  stream: StreamId = 'Science (PCM)',
  board?: BoardId
): SubjectOption[] {
  if (classId === 'Class 9' || classId === 'Class 10') {
    if (board === 'ICSE') {
      return [
        { value: 'Physics', labelEn: 'Physics (ICSE Science Paper 1)', labelHi: 'भौतिक विज्ञान (ICSE पेपर 1)' },
        { value: 'Chemistry', labelEn: 'Chemistry (ICSE Science Paper 2)', labelHi: 'रसायन विज्ञान (ICSE पेपर 2)' },
        { value: 'Biology', labelEn: 'Biology (ICSE Science Paper 3)', labelHi: 'जीव विज्ञान (ICSE पेपर 3)' },
        ...CLASS_9_10_SUBJECTS.filter((s) => s.value !== 'Science'),
      ];
    }
    return CLASS_9_10_SUBJECTS;
  }
  return CLASS_11_12_BY_STREAM[stream] || CLASS_11_12_BY_STREAM['Science (PCM)'];
}

export function getSubjectsForCompetitiveExam(examId: CompetitiveExamId): SubjectOption[] {
  return COMPETITIVE_SUBJECTS[examId] || COMPETITIVE_SUBJECTS['NEET UG'];
}

export function inferDefaultsFromEducationLevel(educationLevel?: string): {
  track: ExamTrack;
  classId: BoardClassId;
  competitiveExam: CompetitiveExamId;
} {
  const raw = (educationLevel || '').toLowerCase();
  if (raw.includes('neet')) {
    return {
      track: 'competitive',
      classId: 'Class 12',
      competitiveExam: raw.includes('foundation') ? 'NEET Foundation (Class 9–10)' : 'NEET UG',
    };
  }
  if (raw.includes('jee')) {
    return {
      track: 'competitive',
      classId: 'Class 12',
      competitiveExam: raw.includes('foundation') ? 'JEE Foundation (Class 9–10)' : 'JEE Main',
    };
  }
  if (raw.includes('9')) {
    return { track: 'board', classId: 'Class 9', competitiveExam: 'NEET Foundation (Class 9–10)' };
  }
  if (raw.includes('11')) {
    return { track: 'board', classId: 'Class 11', competitiveExam: 'JEE Main' };
  }
  if (raw.includes('12')) {
    return { track: 'board', classId: 'Class 12', competitiveExam: 'NEET UG' };
  }
  return { track: 'board', classId: 'Class 10', competitiveExam: 'NEET UG' };
}
