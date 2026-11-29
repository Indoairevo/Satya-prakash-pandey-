
export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  picture?: string;
  isAdmin?: boolean;
  educationLevel: string;
  level?: string;
  points: number;
  streak: number;
  joinedAt: string;
  badges: Badge[];
  progress: UserProgress;
}

export interface UserProgress {
  masteredTopics: string[];
  totalStudyMinutes: number;
  subjectStrengths: Record<string, number>; // 0 to 100
  recentActivity: { date: string; activity: string }[];
}

export interface Badge {
  id: string;
  name: string;
  emoji: string;
  description: string;
  unlockedAt?: string;
}

export type Language = 'en' | 'hi';

export type NewsCategory = 'National' | 'International' | 'Sports' | 'Politics' | 'Economy' | 'Technology' | 'Health';

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  category: NewsCategory;
  imageUrl: string;
  date: string;
  timestamp: number;
  url?: string;
  sourceName?: string;
  titleHi?: string;
  summaryHi?: string;
  takeaways?: string[];
  takeawaysHi?: string[];
  readingTimeMinutes?: number;
}

export type Subject = 
  | 'History' | 'Geography' | 'Economics' | 'Political Science' 
  | 'Sociology' | 'Mathematics' | 'Physics' | 'Chemistry' 
  | 'Biology' | 'Hindi' | 'English' | 'Computer Science'
  | 'General Knowledge' | 'Pedagogy' | 'Reasoning' | 'Psychology';

export interface Fact {
  id: string;
  subject: Subject;
  content: string;
  level: EducationLevel;
}

export interface DeepDiveArticle {
  id: string;
  subject: Subject;
  title: string;
  content: string;
  tags: string[];
  level: EducationLevel;
  imageUrl?: string;
  savedAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  timestamp: Date;
  attachmentType?: 'image' | 'video';
  attachmentUrl?: string; 
  userImage?: string; 
  sources?: { title: string; url: string }[];
  model?: string;
}

// Added 'UPSC/PSC' and 'NEET' to EducationLevel to fix type errors in data/permanentDB.ts
export type EducationLevel = 
  | 'Class 1-12' | 'Class 1' | 'Class 2' | 'Class 3' | 'Class 4' | 'Class 5' 
  | 'Class 6' | 'Class 7' | 'Class 8' | 'Class 9' | 'Class 10' 
  | 'Class 11' | 'Class 12' 
  | 'B.A' | 'B.Sc' | 'B.Com' | 'B.Tech' | 'B.Ed'
  | 'M.A' | 'M.Sc' | 'M.Com' | 'M.Tech' | 'MBA'
  | 'PhD' | 'General Learner' | 'UPSC/PSC' | 'NEET';

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  rationale: string;
  level: string; 
}

export interface ExamQuestion {
  id: string;
  type: 'MCQ' | '2-Mark' | '5-Mark';
  question: string;
  answer?: string;
  hints?: string[];
}

export interface Slide {
    title: string;
    content: string[];
    speakerNotes: string;
}

export interface Presentation {
    id: string;
    topic: string;
    slides: Slide[];
}

export interface CloudInsight {
    category: string;
    summary: string;
    recommendation: string;
}

export interface LMSource {
  id: string;
  title: string;
  content: string;
  type: 'text' | 'url' | 'file';
  selected: boolean;
  timestamp: number;
}

export interface LMGuide {
  summary: string;
  suggestedQuestions: string[];
  topics: string[];
}

export type CompetitionExam = 'UPSC CSE' | 'JEE Mains' | 'JEE Advanced' | 'NEET' | 'SSC CGL' | 'IBPS PO' | 'GATE' | 'CAT' | 'NDA' | 'CTET' | 'UGC NET/JRF' | 'TGT' | 'PGT' | 'State PSC';

export interface CompetitionTopic {
    id: string;
    title: string;
    description: string;
    importance: 'High' | 'Medium' | 'Low';
}

export interface CodeSnippet {
    id: string;
    title: string;
    code: string;
    language: string;
    explanation: string;
    timestamp: number;
}

export interface CareerRoadmap {
    careerTitle: string;
    matchScore: number;
    description: string;
    skillsRequired: string[];
    educationPath: string[]; 
    potentialRoles: string[];
}

export interface MindMapNode {
  id: string;
  label: string;
  color?: string;
  children?: MindMapNode[];
}

export interface StudyPlan {
  examName: string;
  totalDays: number;
  schedule: {
    day: number;
    topics: string[];
    tasks: string[];
    tip?: string;
  }[];
}

export interface Place {
  title: string;
  uri: string;
}

export interface GeoResult {
  text: string;
  places: Place[];
}

export interface DocAnalysisResult {
    id: string;
    title: string; 
    timestamp: number;
    summary: string;
    keyPoints: string[];
    quiz: Question[];
}

export interface Note {
  id: string;
  title: string;
  content: string;
  images: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Folder {
  id: string;
  name: string;
  notes: Note[];
}

export type QuestionType =
  | 'MCQ'
  | 'FillBlank'
  | 'TrueFalse'
  | 'Match'
  | 'OneWord'
  | 'Define'
  | 'Reason'
  | 'Diff'
  | 'Short'
  | 'Long'
  | 'CaseStudy'
  | 'Numerical';

export type PaperMode =
  | 'auto'
  | 'full'
  | 'short'
  | 'medium'
  | 'long'
  | 'mcq_only'
  | 'long_only';

export type NoteDepth = 'short' | 'medium' | 'long';

export type StudyThemeId = 'paper' | 'dark' | 'pastel' | 'vibrant' | 'print';

export type StudyViewMode = 'reading' | 'bullets' | 'charts' | 'memory';

export type StudyVaultKind =
  | 'paper'
  | 'notes'
  | 'flashcards'
  | 'plan'
  | 'quiz'
  | 'questions'
  | 'notebook'
  | 'documind';

export interface StudyVaultItem<T = any> {
  id: string;
  userId: string;
  kind: StudyVaultKind;
  title: string;
  subtitle?: string;
  subject?: string;
  classLevel?: string;
  boardOrExam?: string;
  chapter?: string;
  payload: T;
  createdAt: number;
  updatedAt: number;
}

export interface PaperQuestion {
  id: string;
  type: QuestionType;
  question: string;
  marks: number;
  options?: string[];
  answerKey?: string;
  matchPairs?: { left: string; right: string }[];
}

export interface PaperSection {
  title: string;
  instruction?: string;
  questions: PaperQuestion[];
}

export interface ModelPaper {
  id: string;
  title?: string;
  subject: string;
  level: string;
  board: string;
  chapterFocus?: string;
  paperMode?: PaperMode;
  durationMinutes?: number;
  totalMarks: number;
  sections: PaperSection[];
  createdAt?: number;
}

export interface GradedQuestionResult {
  questionId: string;
  questionText: string;
  userAnswer: string;
  obtainedMarks: number;
  maxMarks: number;
  status: 'Correct' | 'Partial' | 'Incorrect';
  stepCredits?: string;
  spellingIgnored?: boolean;
  feedback: string;
  idealAnswer: string;
}

export interface GradedPaperResult {
  totalScore: number;
  maxScore: number;
  percentage: number;
  grade?: string;
  overallFeedback: string;
  spellingToleranceNote?: string;
  formattingScore?: number;
  formattingSuggestions?: string[];
  questionResults: GradedQuestionResult[];
}

export interface VisualChartSpec {
  type: 'flowchart' | 'comparison' | 'cycle' | 'hierarchy';
  title: string;
  subtitle?: string;
  steps?: { label: string; detail: string }[];
  columns?: string[];
  rows?: string[][];
}

export interface RichNoteSection {
  heading: string;
  explanation: string;
  bullets: string[];
  formula?: string;
  highlightBox?: string;
}

export interface RichNoteDocument {
  id?: string;
  title: string;
  classLevel?: string;
  subject?: string;
  chapter?: string;
  specificTopic?: string;
  depth?: NoteDepth;
  summary: string;
  sections?: RichNoteSection[];
  visualCharts?: VisualChartSpec[];
  keyTerms: { term: string; definition: string }[];
  bulletPoints: string[];
  memoryTricks?: { title: string; mnemonic: string; explanation: string }[];
  solvedExamples?: { question: string; solution: string }[];
  commonMistakes?: string[];
  examTips?: string;
  createdAt?: number;
}

export interface MockPaperResult {
  paperId: string;
  score: number;
  totalQuestions: number;
  timeTaken: number;
  answers: Record<string, number | string>;
  timestamp: number;
}

export interface CompetitionMockPaper {
  id: string;
  examName: CompetitionExam;
  subject: string;
  totalQuestions: number;
  timeLimit: number;
  questions: Question[];
}
