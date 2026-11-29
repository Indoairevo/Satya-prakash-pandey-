import express from 'express';
import http from 'http';
import crypto from 'crypto';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Modality } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import {
  canClaimOrderForFulfillment,
  computeNextSubscriptionExpiry,
  normalizeAdminSubscriptionGrant,
  atomicConsumeInMemoryQuota,
  computeBoundedXpAward,
  buildVisualStudyCardSvg,
  FULFILLMENT_LOCK_TTL_MS,
  FulfillmentStatus,
} from './core/stateGuards';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Load Firebase Project ID from firebase-applet-config.json
let FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || '';
try {
  const fbConfigRaw = fs.readFileSync(path.join(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
  const fbConfig = JSON.parse(fbConfigRaw);
  if (fbConfig?.projectId) {
    FIREBASE_PROJECT_ID = fbConfig.projectId;
  }
} catch {
  console.warn('[Server] firebase-applet-config.json not found; relying on FIREBASE_PROJECT_ID env var.');
}

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Admin emails are configured exclusively via server environment variables (never hardcoded in source)
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

// Official verified Google AI Studio model IDs
const FAST_MODEL = 'gemini-3.1-flash-lite'; // Default economical model for all Free users & quick tasks
const FLAGSHIP_MODEL = 'gemini-4-hydrogen'; // Higher-tier model gated to Plus / Pro / Admin
const EMBEDDING_MODEL = 'gemini-embedding-2'; // Vector embeddings for DocuMind RAG retrieval
const TTS_MODEL = 'gemini-3.8-flash-lite-tts'; // Admin-only speech synthesis
const LIVE_MODEL = 'gemini-3.8-live'; // Admin-only real-time voice tutor
const VALID_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

export type PlanTier = 'free' | 'plus' | 'pro';

interface PlanSpec {
  id: PlanTier;
  name: string;
  priceInr: number;
  amountPaise: number;
  dailyLimit: number;
  dailyPdfIndexLimit: number;
  allowFlagshipModel: boolean;
  durationDays: number;
}

const PLAN_CATALOG: Record<PlanTier, PlanSpec> = {
  free: {
    id: 'free',
    name: 'Free Starter',
    priceInr: 0,
    amountPaise: 0,
    dailyLimit: 5,
    dailyPdfIndexLimit: 2,
    allowFlagshipModel: false,
    durationDays: 0,
  },
  plus: {
    id: 'plus',
    name: 'EduSphere Plus',
    priceInr: 199,
    amountPaise: 19900,
    dailyLimit: 100,
    dailyPdfIndexLimit: 15,
    allowFlagshipModel: true,
    durationDays: 30,
  },
  pro: {
    id: 'pro',
    name: 'EduSphere Pro',
    priceInr: 499,
    amountPaise: 49900,
    dailyLimit: 300,
    dailyPdfIndexLimit: 50,
    allowFlagshipModel: true,
    durationDays: 30,
  },
};

// Razorpay server credentials (never exposed to browser except public RAZORPAY_KEY_ID)
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const RAZORPAY_WEBHOOK_SECRET = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

// --- Firebase Public Certificate Cache for Cryptographic RS256 ID Token Verification ---
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + Math.max(60, maxAgeSec - 60) * 1000;
  return cachedCerts;
}

interface VerifiedAuthUser {
  uid: string;
  email: string;
  email_verified: boolean;
  phone_number?: string;
  isAdmin: boolean;
  name?: string;
  picture?: string;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedAuthUser> {
  if (!token || !FIREBASE_PROJECT_ID) {
    throw new Error('Missing token or Firebase project configuration');
  }
  const decodedHeader = jwt.decode(token, { complete: true });
  const kid =
    decodedHeader && typeof decodedHeader === 'object' && 'header' in decodedHeader
      ? (decodedHeader.header as { kid?: string }).kid
      : undefined;
  if (!kid) {
    throw new Error('Invalid token header');
  }

  let certs = await getFirebasePublicCerts();
  if (!certs[kid]) {
    certsExpiresAt = 0;
    certs = await getFirebasePublicCerts();
  }
  const cert = certs[kid];
  if (!cert) {
    throw new Error('Unknown signing key');
  }

  const payload = jwt.verify(token, cert, {
    algorithms: ['RS256'],
    audience: FIREBASE_PROJECT_ID,
    issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
  }) as jwt.JwtPayload;

  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Invalid token subject');
  }

  const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
  const emailVerified = payload.email_verified === true;
  const phoneNumber = typeof payload.phone_number === 'string' ? payload.phone_number : undefined;
  const hasAdminClaim = payload.admin === true || payload.role === 'admin';
  const isEnvAdmin = Boolean(email && emailVerified && ADMIN_EMAILS.has(email));
  const isAdmin = hasAdminClaim || isEnvAdmin;

  return {
    uid: payload.sub,
    email,
    email_verified: emailVerified,
    phone_number: phoneNumber,
    isAdmin,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
  };
}

// --- Gemini Client Helper (Server-Side Only, Env Var Exclusively) ---
function getGeminiApiKey(): string {
  const key = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  if (!key) {
    throw new Error('Server GEMINI_API_KEY is not configured in environment secrets.');
  }
  return key;
}

function getServerAI(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Server-authoritative model selection:
 * - Economical FAST_MODEL (gemini-3.1-flash-lite) is ALWAYS the default.
 * - Flagship FLAGSHIP_MODEL (gemini-4-hydrogen) is strictly gated to Plus, Pro, or Admin accounts.
 * - Free clients cannot spoof expensive models in request payloads.
 */
function resolveApprovedModel(
  requested: string | undefined,
  plan: PlanTier,
  isAdmin: boolean
): { model: string; downgraded: boolean } {
  const canUseFlagship = isAdmin || PLAN_CATALOG[plan].allowFlagshipModel;
  if (requested === FLAGSHIP_MODEL) {
    if (canUseFlagship) {
      return { model: FLAGSHIP_MODEL, downgraded: false };
    }
    return { model: FAST_MODEL, downgraded: true };
  }
  return { model: FAST_MODEL, downgraded: false };
}

function sanitizeGenerationConfig(rawConfig: any, model: string): Record<string, any> | undefined {
  if (!rawConfig || typeof rawConfig !== 'object') return undefined;
  const clean: Record<string, any> = {};
  if (typeof rawConfig.systemInstruction === 'string' && rawConfig.systemInstruction.trim()) {
    clean.systemInstruction = rawConfig.systemInstruction.slice(0, 8000);
  }
  if (typeof rawConfig.responseMimeType === 'string') {
    clean.responseMimeType = rawConfig.responseMimeType;
  }
  if (rawConfig.responseSchema && typeof rawConfig.responseSchema === 'object') {
    clean.responseSchema = rawConfig.responseSchema;
  }
  if (typeof rawConfig.maxOutputTokens === 'number' && rawConfig.maxOutputTokens > 0) {
    clean.maxOutputTokens = Math.min(16384, Math.floor(rawConfig.maxOutputTokens));
  }
  if (Array.isArray(rawConfig.tools)) {
    clean.tools = rawConfig.tools;
  }
  // Do not forward deprecated sampling/thinkingBudget fields to gemini-4-hydrogen
  if (model !== FLAGSHIP_MODEL && typeof rawConfig.temperature === 'number') {
    clean.temperature = Math.max(0, Math.min(2, rawConfig.temperature));
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

// --- Persistent MongoDB Storage (MANDATORY in Production; Dev-Only Local Fallback in Development) ---
const MONGODB_URI = (process.env.MONGODB_URI || '').trim();

function isMongoReady(): boolean {
  return mongoose.connection.readyState === 1;
}

function assertProductionDatabase(): void {
  if (isProduction && !isMongoReady()) {
    throw new Error('Persistent database (MongoDB) is unavailable in production.');
  }
}

async function initDatabase(): Promise<void> {
  if (isProduction) {
    if (!MONGODB_URI) {
      console.error(
        '[FATAL] MONGODB_URI environment variable is required in production. Ephemeral /tmp storage is disabled so paid subscriptions, payment idempotency records, daily quotas, and DocuMind PDFs are never lost on restart.'
      );
      process.exit(1);
    }
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
      console.log('[MongoDB] Connected successfully (production persistent storage active)');
    } catch (err: any) {
      console.error(
        '[FATAL] Could not connect to MONGODB_URI in production. Refusing to start without persistent database:',
        err?.message || err
      );
      process.exit(1);
    }
    return;
  }

  // Non-production (local development / preview sandbox only)
  if (MONGODB_URI) {
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      console.log('[MongoDB] Connected successfully (development)');
      return;
    } catch (err: any) {
      console.warn(
        '[MongoDB] [DEV ONLY] Connection unavailable in dev mode; using local dev fallback store:',
        err?.message || err
      );
    }
  } else {
    console.warn(
      '[MongoDB] [DEV ONLY] MONGODB_URI is not set; using local dev fallback store (disabled in production).'
    );
  }
}

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String },
  picture: { type: String },
  educationLevel: { type: String, default: 'Class 10 (Board)' },
  points: { type: Number, default: 100 },
  streak: { type: Number, default: 1 },
  joinedAt: { type: Date, default: Date.now },
});
const UserModel: mongoose.Model<any> =
  (mongoose.models.User as mongoose.Model<any>) || mongoose.model('User', userSchema);

const dailyUsageSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true }, // `${uid}:${YYYY-MM-DD}`
  uid: { type: String, required: true, index: true },
  dateKey: { type: String, required: true },
  count: { type: Number, default: 0 },
  pdfIndexCount: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now },
});
const DailyUsageModel: mongoose.Model<any> =
  (mongoose.models.DailyUsage as mongoose.Model<any>) || mongoose.model('DailyUsage', dailyUsageSchema);

const subscriptionSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true, index: true },
  plan: { type: String, enum: ['free', 'plus', 'pro'], default: 'free' },
  expiresAt: { type: Number, default: 0 },
  razorpayOrderId: { type: String },
  razorpayPaymentId: { type: String },
  appliedOrderIds: { type: [String], default: [] },
  appliedGrantIds: { type: [String], default: [] },
  updatedAt: { type: Date, default: Date.now },
});
const SubscriptionModel: mongoose.Model<any> =
  (mongoose.models.Subscription as mongoose.Model<any>) ||
  mongoose.model('Subscription', subscriptionSchema);

const subscriptionGrantSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, index: true },
  grantId: { type: String, required: true },
  plan: { type: String, enum: ['plus', 'pro'], required: true },
  durationDays: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'applied'], default: 'pending' },
  assignedBy: { type: String, required: true },
  assignedAt: { type: Date, default: Date.now },
  appliedUid: { type: String },
  appliedAt: { type: Date },
});
const SubscriptionGrantModel = (
  mongoose.models.SubscriptionGrant || mongoose.model('SubscriptionGrant', subscriptionGrantSchema)
) as mongoose.Model<any>;

const paymentOrderSchema = new mongoose.Schema({
  orderId: { type: String, required: true, unique: true, index: true },
  uid: { type: String, required: true, index: true },
  planId: { type: String, enum: ['plus', 'pro'], required: true },
  amountPaise: { type: Number, required: true },
  status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
  fulfilled: { type: Boolean, default: false, index: true },
  fulfillmentStatus: {
    type: String,
    enum: ['pending', 'activating', 'completed'],
    default: 'pending',
    index: true,
  },
  fulfillmentClaimedAt: { type: Date },
  paymentId: { type: String },
  fulfilledAt: { type: Date },
  webhookEventIds: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});
const PaymentOrderModel: mongoose.Model<any> =
  (mongoose.models.PaymentOrder as mongoose.Model<any>) ||
  mongoose.model('PaymentOrder', paymentOrderSchema);

const userProgressSchema = new mongoose.Schema({
  uid: { type: String, required: true, unique: true, index: true },
  points: { type: Number, default: 100 },
  streak: { type: Number, default: 1 },
  lastActiveDate: { type: String, default: '' },
  dailyXpDate: { type: String, default: '' },
  dailyXpEarned: { type: Number, default: 0 },
  badges: { type: [String], default: [] },
  updatedAt: { type: Date, default: Date.now },
});
const UserProgressModel: mongoose.Model<any> =
  (mongoose.models.UserProgress as mongoose.Model<any>) ||
  mongoose.model('UserProgress', userProgressSchema);

const indexedDocumentSchema = new mongoose.Schema({
  docId: { type: String, required: true, unique: true, index: true },
  ownerUid: { type: String, required: true, index: true },
  title: { type: String, required: true },
  totalChars: { type: Number, required: true },
  chunkCount: { type: Number, required: true },
  embeddingEngine: { type: String, enum: ['gemini-embedding-2', 'lexical-bm25'], required: true },
  chunks: [
    {
      _id: false,
      index: { type: Number, required: true },
      text: { type: String, required: true },
      embedding: { type: [Number], default: undefined },
    },
  ],
  analysis: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  createdAt: { type: Number, required: true, index: true },
  updatedAt: { type: Number, required: true },
});
indexedDocumentSchema.index({ ownerUid: 1, createdAt: -1 });
const IndexedDocumentModel: mongoose.Model<any> =
  (mongoose.models.IndexedDocument as mongoose.Model<any>) ||
  mongoose.model('IndexedDocument', indexedDocumentSchema);

const answerFeedbackSchema = new mongoose.Schema({
  uid: { type: String, required: true, index: true },
  source: { type: String, enum: ['documind', 'doubt-chat'], required: true },
  rating: { type: String, enum: ['up', 'down'], required: true },
  messageId: { type: String, required: true },
  docId: { type: String },
  question: { type: String },
  createdAt: { type: Date, default: Date.now },
});
answerFeedbackSchema.index({ uid: 1, messageId: 1 }, { unique: true });
const AnswerFeedbackModel: mongoose.Model<any> =
  (mongoose.models.AnswerFeedback as mongoose.Model<any>) ||
  mongoose.model('AnswerFeedback', answerFeedbackSchema);

const coachingRequestSchema = new mongoose.Schema({
  requestId: { type: String, required: true, unique: true, index: true },
  contactName: { type: String, required: true },
  instituteName: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String, required: true },
  city: { type: String, required: true },
  studentCount: { type: String, enum: ['<50', '50-150', '150-500', '500+'], required: true },
  targetTrack: {
    type: String,
    enum: ['Class 9-10 Board', 'Class 11-12 Board', 'JEE / NEET Foundation', 'All Tracks'],
    required: true,
  },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['new', 'contacted', 'approved'], default: 'new', index: true },
  createdAt: { type: Date, default: Date.now, index: true },
});
const CoachingRequestModel: mongoose.Model<any> =
  (mongoose.models.CoachingRequest as mongoose.Model<any>) ||
  mongoose.model('CoachingRequest', coachingRequestSchema);

interface StoredCoachingRequest {
  requestId: string;
  contactName: string;
  instituteName: string;
  phone: string;
  email: string;
  city: string;
  studentCount: '<50' | '50-150' | '150-500' | '500+';
  targetTrack: 'Class 9-10 Board' | 'Class 11-12 Board' | 'JEE / NEET Foundation' | 'All Tracks';
  notes: string;
  status: 'new' | 'contacted' | 'approved';
  createdAt: string;
}

const DEV_COACHING_STORE_PATH = '/tmp/edusphere_coaching_requests.json';

function loadDevCoachingRequests(): StoredCoachingRequest[] {
  try {
    if (fs.existsSync(DEV_COACHING_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_COACHING_STORE_PATH, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore corrupt local dev store
  }
  return [];
}

function saveDevCoachingRequests(list: StoredCoachingRequest[]): void {
  try {
    fs.writeFileSync(DEV_COACHING_STORE_PATH, JSON.stringify(list, null, 2), 'utf8');
  } catch {
    // ignore local write failures in restricted environments
  }
}

const backgroundJobSchema = new mongoose.Schema({
  jobId: { type: String, required: true, unique: true, index: true },
  userId: { type: String, required: true, index: true },
  feature: {
    type: String,
    enum: ['paper', 'notes', 'flashcards', 'plan', 'quiz', 'questions'],
    required: true,
    index: true,
  },
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  status: {
    type: String,
    enum: ['queued', 'running', 'completed', 'failed'],
    default: 'running',
    index: true,
  },
  progress: { type: Number, default: 10 },
  resultText: { type: String, default: '' },
  error: { type: String, default: '' },
  createdAt: { type: Number, default: () => Date.now(), index: true },
  updatedAt: { type: Number, default: () => Date.now() },
  completedAt: { type: Number, default: 0 },
});
backgroundJobSchema.index({ userId: 1, createdAt: -1 });
const BackgroundJobModel: mongoose.Model<any> =
  (mongoose.models.BackgroundJob as mongoose.Model<any>) ||
  mongoose.model('BackgroundJob', backgroundJobSchema);

interface StoredBackgroundJob {
  jobId: string;
  userId: string;
  feature: 'paper' | 'notes' | 'flashcards' | 'plan' | 'quiz' | 'questions';
  title: string;
  subtitle: string;
  meta: Record<string, any>;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  resultText?: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

const DEV_BG_JOBS_PATH = '/tmp/edusphere_bg_jobs.json';

function loadDevBgJobs(): StoredBackgroundJob[] {
  try {
    if (fs.existsSync(DEV_BG_JOBS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_BG_JOBS_PATH, 'utf8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore corrupt dev file
  }
  return [];
}

function saveDevBgJobs(jobs: StoredBackgroundJob[]): void {
  try {
    fs.writeFileSync(DEV_BG_JOBS_PATH, JSON.stringify(jobs.slice(0, 150), null, 2), 'utf8');
  } catch {
    // ignore local write failures
  }
}

async function upsertBgJob(job: StoredBackgroundJob): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    await BackgroundJobModel.findOneAndUpdate(
      { jobId: job.jobId },
      { $set: job },
      { upsert: true, new: true }
    );
    return;
  }
  const list = loadDevBgJobs();
  const idx = list.findIndex((j) => j.jobId === job.jobId);
  if (idx >= 0) {
    list[idx] = job;
  } else {
    list.unshift(job);
  }
  saveDevBgJobs(list);
}

async function updateBgJobFields(
  jobId: string,
  patch: Partial<StoredBackgroundJob>
): Promise<void> {
  const updatedAt = Date.now();
  if (mongoose.connection.readyState === 1) {
    await BackgroundJobModel.findOneAndUpdate(
      { jobId },
      { $set: { ...patch, updatedAt } }
    );
    return;
  }
  const list = loadDevBgJobs();
  const idx = list.findIndex((j) => j.jobId === jobId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...patch, updatedAt };
    saveDevBgJobs(list);
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

interface AdminManagedUser {
  id: string;
  name: string;
  email: string;
  educationLevel: string;
  points: number;
  streak: number;
  joinedAt: string;
}

interface StoredChunk {
  index: number;
  text: string;
  embedding?: number[];
}

interface IndexedChunk extends StoredChunk {
  tokens: string[];
}

interface IndexedDocument {
  docId: string;
  ownerUid: string;
  title: string;
  totalChars: number;
  chunkCount: number;
  chunks: IndexedChunk[];
  embeddingEngine: 'gemini-embedding-2' | 'lexical-bm25';
  analysis?: any | null;
  createdAt: number;
  updatedAt: number;
}

interface IndexedDocumentSummary {
  docId: string;
  title: string;
  chunkCount: number;
  totalChars: number;
  embeddingEngine: 'gemini-embedding-2' | 'lexical-bm25';
  hasAnalysis: boolean;
  createdAt: number;
}

interface DevLocalStoreState {
  usage: Record<string, number>;
  pdfUsage: Record<string, number>;
  subscriptions: Record<
    string,
    {
      plan: PlanTier;
      expiresAt: number;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      appliedOrderIds: string[];
      appliedGrantIds?: string[];
    }
  >;
  subscriptionGrants: Record<
    string,
    {
      email: string;
      grantId: string;
      plan: 'plus' | 'pro';
      durationDays: number;
      status: 'pending' | 'applied';
      assignedBy: string;
      assignedAt: number;
      appliedUid?: string;
      appliedAt?: number;
    }
  >;
  orders: Record<
    string,
    {
      uid: string;
      planId: 'plus' | 'pro';
      amountPaise: number;
      status: 'created' | 'paid';
      fulfilled: boolean;
      fulfillmentStatus?: FulfillmentStatus;
      fulfillmentClaimedAt?: number;
      paymentId?: string;
      fulfilledAt?: number;
      webhookEventIds: string[];
    }
  >;
  progress: Record<
    string,
    {
      points: number;
      streak: number;
      lastActiveDate: string;
      dailyXpDate: string;
      dailyXpEarned: number;
      badges: string[];
    }
  >;
  documents: Record<
    string,
    {
      docId: string;
      ownerUid: string;
      title: string;
      totalChars: number;
      chunkCount: number;
      chunks: StoredChunk[];
      embeddingEngine: 'gemini-embedding-2' | 'lexical-bm25';
      analysis?: any | null;
      createdAt: number;
      updatedAt: number;
    }
  >;
}

// DEV-ONLY local JSON persistence (strictly disabled when NODE_ENV === 'production')
const DEV_LOCAL_STORE_PATH = path.join('/tmp', 'edusphere_dev_store.json');
const memoryAdminUsers = new Map<string, AdminManagedUser>();

let devLocalStore: DevLocalStoreState = {
  usage: {},
  pdfUsage: {},
  subscriptions: {},
  subscriptionGrants: {},
  orders: {},
  progress: {},
  documents: {},
};

if (!isProduction) {
  try {
    if (fs.existsSync(DEV_LOCAL_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DEV_LOCAL_STORE_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        devLocalStore = {
          usage: parsed.usage || {},
          pdfUsage: parsed.pdfUsage || {},
          subscriptions: parsed.subscriptions || {},
          subscriptionGrants: parsed.subscriptionGrants || {},
          orders: parsed.orders || {},
          progress: parsed.progress || {},
          documents: parsed.documents || {},
        };
      }
    }
  } catch {
    // start fresh in dev
  }
}

function persistDevLocalStore() {
  if (isProduction) return;
  try {
    fs.writeFileSync(DEV_LOCAL_STORE_PATH, JSON.stringify(devLocalStore), 'utf8');
  } catch {
    // non-fatal on read-only fs in dev
  }
}

function getISTDateKey(): { dateKey: string; resetsAt: string } {
  // India Standard Time (UTC+5:30) daily reset
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const istDate = new Date(istMs);
  const yyyy = istDate.getUTCFullYear();
  const mm = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istDate.getUTCDate()).padStart(2, '0');
  const nextMidnightIstUtcMs =
    Date.UTC(yyyy, istDate.getUTCMonth(), istDate.getUTCDate() + 1, 0, 0, 0) - 5.5 * 60 * 60 * 1000;
  return {
    dateKey: `${yyyy}-${mm}-${dd}`,
    resetsAt: new Date(nextMidnightIstUtcMs).toISOString(),
  };
}

async function applyPendingSubscriptionGrant(uid: string, rawEmail: string): Promise<void> {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;

  if (isMongoReady()) {
    const grant = await SubscriptionGrantModel.findOne({ email, status: 'pending' }).lean();
    if (!grant) return;

    const grantId = String(grant.grantId);
    const plan = grant.plan as 'plus' | 'pro';
    const durationMs = Number(grant.durationDays) * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const alreadyApplied = { $in: [grantId, { $ifNull: ['$appliedGrantIds', []] }] };
    const activeSamePlan = {
      $and: [
        { $eq: ['$plan', plan] },
        { $gt: [{ $ifNull: ['$expiresAt', 0] }, now] },
      ],
    };

    await SubscriptionModel.findOneAndUpdate(
      { uid },
      [
        {
          $set: {
            uid: { $ifNull: ['$uid', uid] },
            plan: { $cond: [alreadyApplied, '$plan', plan] },
            expiresAt: {
              $cond: [
                alreadyApplied,
                '$expiresAt',
                {
                  $add: [
                    { $cond: [activeSamePlan, '$expiresAt', now] },
                    durationMs,
                  ],
                },
              ],
            },
            appliedGrantIds: {
              $setUnion: [{ $ifNull: ['$appliedGrantIds', []] }, [grantId]],
            },
            updatedAt: { $cond: [alreadyApplied, '$updatedAt', new Date(now)] },
          },
        },
      ],
      { upsert: true, new: true }
    );

    const appliedSubscription = await SubscriptionModel.findOne(
      { uid, appliedGrantIds: grantId },
      { uid: 1 }
    ).lean();
    if (appliedSubscription) {
      await SubscriptionGrantModel.updateOne(
        { email, grantId, status: 'pending' },
        { $set: { status: 'applied', appliedUid: uid, appliedAt: new Date() } }
      );
    }
    return;
  }

  const grant = devLocalStore.subscriptionGrants[email];
  if (!grant || grant.status !== 'pending') return;

  const current = devLocalStore.subscriptions[uid] || {
    plan: 'free' as PlanTier,
    expiresAt: 0,
    appliedOrderIds: [],
    appliedGrantIds: [],
  };
  const appliedGrantIds = current.appliedGrantIds || [];
  if (!appliedGrantIds.includes(grant.grantId)) {
    current.expiresAt = computeNextSubscriptionExpiry(
      current.plan,
      current.expiresAt,
      grant.plan,
      grant.durationDays
    );
    current.plan = grant.plan;
    current.appliedGrantIds = [...appliedGrantIds, grant.grantId];
    devLocalStore.subscriptions[uid] = current;
  }
  grant.status = 'applied';
  grant.appliedUid = uid;
  grant.appliedAt = Date.now();
  persistDevLocalStore();
}

async function getUserPlan(uid: string, verifiedEmail = ''): Promise<{ plan: PlanTier; expiresAt: number }> {
  assertProductionDatabase();
  if (verifiedEmail) {
    await applyPendingSubscriptionGrant(uid, verifiedEmail);
  }
  const now = Date.now();
  if (isMongoReady()) {
    const sub = await SubscriptionModel.findOne({ uid: String(uid) }).lean();
    if (sub && sub.plan !== 'free' && Number(sub.expiresAt) > now) {
      return { plan: sub.plan as PlanTier, expiresAt: Number(sub.expiresAt) };
    }
    return { plan: 'free', expiresAt: 0 };
  }
  const local = devLocalStore.subscriptions[uid];
  if (local && local.plan !== 'free' && local.expiresAt > now) {
    return { plan: local.plan, expiresAt: local.expiresAt };
  }
  return { plan: 'free', expiresAt: 0 };
}

interface FulfillOrderParams {
  orderId: string;
  paymentId: string;
  uid: string;
  planId: 'plus' | 'pro';
  eventId?: string;
}

/**
 * Crash-safe, recoverable payment & subscription fulfillment state machine
 * shared by both /api/payments/verify and /api/payments/webhook.
 *
 * State transitions:
 *   pending -> activating -> (idempotent subscription upsert guarded by appliedOrderIds) -> completed
 *
 * If the server crashes between claiming an order and updating the subscription, the order remains
 * in `activating` (NOT `fulfilled: true`), allowing webhook retries or verify retries after the lock
 * TTL to recover cleanly without ever double-extending the subscription.
 */
async function fulfillOrderIdempotently(
  params: FulfillOrderParams
): Promise<{ plan: PlanTier; expiresAt: number; alreadyProcessed: boolean }> {
  assertProductionDatabase();
  const orderId = String(params.orderId).trim();
  const paymentId = String(params.paymentId).trim();
  const uid = String(params.uid).trim();
  const planId = params.planId;
  const eventId = params.eventId ? String(params.eventId).trim() : '';
  const spec = PLAN_CATALOG[planId];
  const now = Date.now();
  const staleLockCutoff = new Date(now - FULFILLMENT_LOCK_TTL_MS);

  if (isMongoReady()) {
    // Step 1: Ensure order record exists & atomically transition into 'activating' (NOT completed yet)
    let claimed = await PaymentOrderModel.findOneAndUpdate(
      {
        orderId,
        fulfilled: { $ne: true },
        fulfillmentStatus: { $ne: 'completed' },
        $or: [
          { fulfillmentStatus: { $exists: false } },
          { fulfillmentStatus: 'pending' },
          { fulfillmentStatus: 'activating', fulfillmentClaimedAt: { $lte: staleLockCutoff } },
        ],
      },
      {
        $set: {
          status: 'paid',
          fulfillmentStatus: 'activating',
          fulfillmentClaimedAt: new Date(now),
          paymentId,
        },
        ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}),
      },
      { new: true }
    ).lean();

    if (!claimed) {
      const existingOrder = await PaymentOrderModel.findOne({ orderId }).lean();
      if (existingOrder) {
        if (eventId) {
          await PaymentOrderModel.updateOne(
            { orderId },
            { $addToSet: { webhookEventIds: eventId } }
          );
        }
        const state = canClaimOrderForFulfillment(existingOrder, now);
        if (state === 'completed') {
          const current = await getUserPlan(String(existingOrder.uid || uid));
          return { plan: current.plan, expiresAt: current.expiresAt, alreadyProcessed: true };
        }
        if (state === 'in_flight') {
          // Another request is actively finishing this exact order right now.
          // Check if subscription already applied; otherwise return retryable state.
          const currentSub = await SubscriptionModel.findOne({ uid: String(existingOrder.uid || uid) }).lean();
          if (currentSub?.appliedOrderIds?.includes(orderId)) {
            await PaymentOrderModel.updateOne(
              { orderId },
              { $set: { fulfilled: true, fulfillmentStatus: 'completed', fulfilledAt: new Date() } }
            );
            return {
              plan: (currentSub.plan as PlanTier) || planId,
              expiresAt: Number(currentSub.expiresAt || 0),
              alreadyProcessed: true,
            };
          }
          throw new Error('ORDER_ACTIVATION_IN_PROGRESS');
        }
      } else {
        // Webhook arrived before local order record existed — insert in 'activating' state first
        try {
          claimed = await PaymentOrderModel.create({
            orderId,
            uid,
            planId,
            amountPaise: spec.amountPaise,
            status: 'paid',
            fulfilled: false,
            fulfillmentStatus: 'activating',
            fulfillmentClaimedAt: new Date(now),
            paymentId,
            webhookEventIds: eventId ? [eventId] : [],
          });
        } catch (err: any) {
          if (err?.code === 11000) {
            const current = await getUserPlan(uid);
            return { plan: current.plan, expiresAt: current.expiresAt, alreadyProcessed: true };
          }
          throw err;
        }
      }
    }

    const targetUid = String(claimed?.uid || uid);

    // Step 2: Apply subscription extension idempotently (guarded by appliedOrderIds: { $ne: orderId })
    const existingSub = await SubscriptionModel.findOne({ uid: targetUid }).lean();
    let finalPlan: PlanTier = planId;
    let finalExpiresAt = 0;
    let alreadyAppliedToSub = false;

    if (
      existingSub &&
      Array.isArray(existingSub.appliedOrderIds) &&
      existingSub.appliedOrderIds.includes(orderId)
    ) {
      alreadyAppliedToSub = true;
      finalPlan = (existingSub.plan as PlanTier) || planId;
      finalExpiresAt = Number(existingSub.expiresAt || 0);
    } else {
      const expiresAt = computeNextSubscriptionExpiry(
        existingSub?.plan,
        existingSub?.expiresAt,
        planId,
        spec.durationDays,
        now
      );

      try {
        const updatedSub = await SubscriptionModel.findOneAndUpdate(
          { uid: targetUid, appliedOrderIds: { $ne: orderId } },
          {
            $set: {
              uid: targetUid,
              plan: planId,
              expiresAt,
              razorpayOrderId: orderId,
              razorpayPaymentId: paymentId,
              updatedAt: new Date(),
            },
            $addToSet: { appliedOrderIds: orderId },
          },
          { upsert: true, new: true }
        ).lean();

        finalPlan = (updatedSub?.plan as PlanTier) || planId;
        finalExpiresAt = Number(updatedSub?.expiresAt || expiresAt);
      } catch (err: any) {
        if (err?.code === 11000) {
          const refreshed = await SubscriptionModel.findOne({ uid: targetUid }).lean();
          alreadyAppliedToSub = Boolean(refreshed?.appliedOrderIds?.includes(orderId));
          finalPlan = (refreshed?.plan as PlanTier) || planId;
          finalExpiresAt = Number(refreshed?.expiresAt || 0);
        } else {
          // Leave order in 'activating' so webhook retry can recover cleanly
          throw err;
        }
      }
    }

    // Step 3: ONLY after subscription write succeeded, transition order to completed + fulfilled: true
    await PaymentOrderModel.updateOne(
      { orderId },
      {
        $set: {
          status: 'paid',
          fulfilled: true,
          fulfillmentStatus: 'completed',
          paymentId,
          fulfilledAt: new Date(),
        },
        ...(eventId ? { $addToSet: { webhookEventIds: eventId } } : {}),
      }
    );

    return {
      plan: finalPlan,
      expiresAt: finalExpiresAt,
      alreadyProcessed: alreadyAppliedToSub,
    };
  }

  // Dev-only local fallback: update subscription BEFORE marking order completed
  const existingOrder = devLocalStore.orders[orderId];
  if (canClaimOrderForFulfillment(existingOrder, now) === 'completed') {
    if (eventId && existingOrder && !existingOrder.webhookEventIds.includes(eventId)) {
      existingOrder.webhookEventIds.push(eventId);
      persistDevLocalStore();
    }
    const current = await getUserPlan(existingOrder?.uid || uid);
    return { plan: current.plan, expiresAt: current.expiresAt, alreadyProcessed: true };
  }

  const existingSub = devLocalStore.subscriptions[uid];
  let alreadyProcessed = false;
  let expiresAt = existingSub?.expiresAt || 0;

  if (existingSub && existingSub.appliedOrderIds.includes(orderId)) {
    alreadyProcessed = true;
  } else {
    expiresAt = computeNextSubscriptionExpiry(
      existingSub?.plan,
      existingSub?.expiresAt,
      planId,
      spec.durationDays,
      now
    );
    devLocalStore.subscriptions[uid] = {
      plan: planId,
      expiresAt,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      appliedOrderIds: [...(existingSub?.appliedOrderIds || []), orderId],
    };
  }

  devLocalStore.orders[orderId] = {
    uid,
    planId,
    amountPaise: spec.amountPaise,
    status: 'paid',
    fulfilled: true,
    fulfillmentStatus: 'completed',
    fulfillmentClaimedAt: now,
    paymentId,
    fulfilledAt: now,
    webhookEventIds: eventId
      ? Array.from(new Set([...(existingOrder?.webhookEventIds || []), eventId]))
      : existingOrder?.webhookEventIds || [],
  };

  persistDevLocalStore();
  return { plan: planId, expiresAt, alreadyProcessed };
}

async function getDailyUsageCounts(
  uid: string,
  dateKey: string
): Promise<{ aiCount: number; pdfIndexCount: number }> {
  assertProductionDatabase();
  const key = `${uid}:${dateKey}`;
  if (isMongoReady()) {
    const doc = await DailyUsageModel.findOne({ key }).lean();
    return {
      aiCount: doc ? Number(doc.count || 0) : 0,
      pdfIndexCount: doc ? Number(doc.pdfIndexCount || 0) : 0,
    };
  }
  return {
    aiCount: devLocalStore.usage[key] || 0,
    pdfIndexCount: devLocalStore.pdfUsage[key] || 0,
  };
}

/**
 * Atomic conditional daily quota reservation.
 * Prevents concurrent requests from reading the same stale count and bypassing daily limits.
 */
async function tryConsumeDailyQuota(
  uid: string,
  dateKey: string,
  field: 'count' | 'pdfIndexCount',
  limit: number
): Promise<{ allowed: boolean; used: number }> {
  assertProductionDatabase();
  const key = `${uid}:${dateKey}`;

  if (isMongoReady()) {
    // 1. Atomic conditional increment on existing doc if strictly below limit
    const updated = await DailyUsageModel.findOneAndUpdate(
      { key, [field]: { $lt: limit } },
      { $inc: { [field]: 1 }, $set: { uid, dateKey, updatedAt: new Date() } },
      { new: true }
    ).lean();

    if (updated) {
      return { allowed: true, used: Number(updated[field] || 1) };
    }

    // 2. Check if document already exists (meaning limit was already reached)
    const existing = await DailyUsageModel.findOne({ key }).lean();
    if (existing) {
      const currentVal = Number(existing[field] || 0);
      if (currentVal >= limit) {
        return { allowed: false, used: currentVal };
      }
      // Edge case where field was missing on an older document
      const patched = await DailyUsageModel.findOneAndUpdate(
        {
          key,
          $or: [{ [field]: { $exists: false } }, { [field]: { $lt: limit } }],
        },
        { $inc: { [field]: 1 }, $set: { updatedAt: new Date() } },
        { new: true }
      ).lean();
      if (patched) {
        return { allowed: true, used: Number(patched[field] || 1) };
      }
      return { allowed: false, used: limit };
    }

    // 3. First request of the day — atomically insert with count=1 (guarded by unique key)
    if (limit <= 0) {
      return { allowed: false, used: 0 };
    }
    try {
      await DailyUsageModel.create({
        key,
        uid,
        dateKey,
        count: field === 'count' ? 1 : 0,
        pdfIndexCount: field === 'pdfIndexCount' ? 1 : 0,
        updatedAt: new Date(),
      });
      return { allowed: true, used: 1 };
    } catch (err: any) {
      if (err?.code === 11000) {
        // Concurrent first insert won the race — retry atomic conditional increment once
        const retried = await DailyUsageModel.findOneAndUpdate(
          { key, [field]: { $lt: limit } },
          { $inc: { [field]: 1 }, $set: { updatedAt: new Date() } },
          { new: true }
        ).lean();
        if (retried) {
          return { allowed: true, used: Number(retried[field] || 1) };
        }
        const latest = await DailyUsageModel.findOne({ key }).lean();
        return { allowed: false, used: Number(latest?.[field] || limit) };
      }
      throw err;
    }
  }

  // Dev-only atomic synchronous check-and-increment
  const bucket = field === 'count' ? devLocalStore.usage : devLocalStore.pdfUsage;
  const result = atomicConsumeInMemoryQuota(bucket, key, limit);
  if (result.allowed) {
    persistDevLocalStore();
  }
  return result;
}

async function getUserProgressRecord(uid: string): Promise<{
  points: number;
  streak: number;
  badges: string[];
}> {
  assertProductionDatabase();
  if (isMongoReady()) {
    const doc = await UserProgressModel.findOne({ uid }).lean();
    return {
      points: doc ? Number(doc.points ?? 100) : 100,
      streak: doc ? Number(doc.streak ?? 1) : 1,
      badges: Array.isArray(doc?.badges) ? doc.badges : [],
    };
  }
  const local = devLocalStore.progress[uid];
  return {
    points: local ? local.points : 100,
    streak: local ? local.streak : 1,
    badges: local ? local.badges : [],
  };
}

async function awardUserProgressXp(
  uid: string,
  requestedAmount: number
): Promise<{ points: number; streak: number; badges: string[]; awarded: number; capped: boolean }> {
  assertProductionDatabase();
  const { dateKey } = getISTDateKey();

  if (isMongoReady()) {
    const existing = await UserProgressModel.findOne({ uid }).lean();
    const currentPoints = existing ? Number(existing.points ?? 100) : 100;
    const currentStreak = existing ? Number(existing.streak ?? 1) : 1;
    const alreadyEarnedToday = existing?.dailyXpDate === dateKey ? Number(existing.dailyXpEarned || 0) : 0;

    const { awarded, nextDailyEarned, capped } = computeBoundedXpAward(
      requestedAmount,
      alreadyEarnedToday
    );

    const nextPoints = Math.min(10_000_000, currentPoints + awarded);
    const nextStreak =
      existing?.lastActiveDate && existing.lastActiveDate !== dateKey
        ? Math.min(100_000, currentStreak + 1)
        : currentStreak;

    const updated = await UserProgressModel.findOneAndUpdate(
      { uid },
      {
        $set: {
          uid,
          points: nextPoints,
          streak: nextStreak,
          lastActiveDate: dateKey,
          dailyXpDate: dateKey,
          dailyXpEarned: nextDailyEarned,
          updatedAt: new Date(),
        },
        $setOnInsert: { badges: [] },
      },
      { upsert: true, new: true }
    ).lean();

    return {
      points: Number(updated?.points ?? nextPoints),
      streak: Number(updated?.streak ?? nextStreak),
      badges: Array.isArray(updated?.badges) ? updated.badges : [],
      awarded,
      capped,
    };
  }

  const local = devLocalStore.progress[uid] || {
    points: 100,
    streak: 1,
    lastActiveDate: dateKey,
    dailyXpDate: dateKey,
    dailyXpEarned: 0,
    badges: [],
  };
  const alreadyEarnedToday = local.dailyXpDate === dateKey ? local.dailyXpEarned : 0;
  const { awarded, nextDailyEarned, capped } = computeBoundedXpAward(
    requestedAmount,
    alreadyEarnedToday
  );
  local.points = Math.min(10_000_000, local.points + awarded);
  if (local.lastActiveDate && local.lastActiveDate !== dateKey) {
    local.streak = Math.min(100_000, local.streak + 1);
  }
  local.lastActiveDate = dateKey;
  local.dailyXpDate = dateKey;
  local.dailyXpEarned = nextDailyEarned;
  devLocalStore.progress[uid] = local;
  persistDevLocalStore();

  return {
    points: local.points,
    streak: local.streak,
    badges: local.badges,
    awarded,
    capped,
  };
}

// --- DocuMind Persistent Chunking & Vector RAG Store (Database-Backed + Read-Through Cache) ---
const MAX_DOCS_PER_USER = 15;
const MAX_READ_CACHE_DOCS = 40;
const DOC_ID_PATTERN = /^doc_[a-zA-Z0-9_-]{4,64}$/;
const docReadCache = new Map<string, IndexedDocument>();

function tokenizeForRetrieval(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function hydrateDocument(raw: {
  docId: string;
  ownerUid: string;
  title: string;
  totalChars: number;
  chunkCount?: number;
  chunks: StoredChunk[];
  embeddingEngine: 'gemini-embedding-2' | 'lexical-bm25';
  analysis?: any | null;
  createdAt: number;
  updatedAt?: number;
}): IndexedDocument {
  const chunks: IndexedChunk[] = (raw.chunks || []).map((c) => ({
    index: c.index,
    text: c.text,
    embedding: Array.isArray(c.embedding) && c.embedding.length > 0 ? c.embedding : undefined,
    tokens: tokenizeForRetrieval(c.text),
  }));
  return {
    docId: raw.docId,
    ownerUid: raw.ownerUid,
    title: raw.title,
    totalChars: raw.totalChars,
    chunkCount: raw.chunkCount ?? chunks.length,
    chunks,
    embeddingEngine: raw.embeddingEngine,
    analysis: raw.analysis ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt ?? raw.createdAt,
  };
}

function cacheIndexedDoc(doc: IndexedDocument) {
  if (docReadCache.has(doc.docId)) {
    docReadCache.delete(doc.docId);
  } else if (docReadCache.size >= MAX_READ_CACHE_DOCS) {
    const oldestKey = docReadCache.keys().next().value;
    if (oldestKey) docReadCache.delete(oldestKey);
  }
  docReadCache.set(doc.docId, doc);
}

async function saveIndexedDocument(doc: IndexedDocument): Promise<void> {
  assertProductionDatabase();
  const compactChunks: StoredChunk[] = doc.chunks.map((c) => ({
    index: c.index,
    text: c.text,
    ...(c.embedding && c.embedding.length > 0 ? { embedding: c.embedding } : {}),
  }));

  if (isMongoReady()) {
    await IndexedDocumentModel.create({
      docId: doc.docId,
      ownerUid: doc.ownerUid,
      title: doc.title,
      totalChars: doc.totalChars,
      chunkCount: doc.chunkCount,
      embeddingEngine: doc.embeddingEngine,
      chunks: compactChunks,
      analysis: doc.analysis ?? null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });

    // Enforce per-user library cap (keep newest MAX_DOCS_PER_USER documents)
    const userDocs = await IndexedDocumentModel.find(
      { ownerUid: doc.ownerUid },
      { docId: 1 }
    )
      .sort({ createdAt: -1 })
      .lean();
    if (userDocs.length > MAX_DOCS_PER_USER) {
      const toDeleteIds = userDocs.slice(MAX_DOCS_PER_USER).map((d: any) => String(d.docId));
      await IndexedDocumentModel.deleteMany({ ownerUid: doc.ownerUid, docId: { $in: toDeleteIds } });
      for (const id of toDeleteIds) docReadCache.delete(id);
    }

    cacheIndexedDoc(doc);
    return;
  }

  // Dev-only local store
  devLocalStore.documents[doc.docId] = {
    docId: doc.docId,
    ownerUid: doc.ownerUid,
    title: doc.title,
    totalChars: doc.totalChars,
    chunkCount: doc.chunkCount,
    chunks: compactChunks,
    embeddingEngine: doc.embeddingEngine,
    analysis: doc.analysis ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
  const owned = Object.values(devLocalStore.documents)
    .filter((d) => d.ownerUid === doc.ownerUid)
    .sort((a, b) => b.createdAt - a.createdAt);
  for (const extra of owned.slice(MAX_DOCS_PER_USER)) {
    delete devLocalStore.documents[extra.docId];
    docReadCache.delete(extra.docId);
  }
  persistDevLocalStore();
  cacheIndexedDoc(doc);
}

async function loadIndexedDocument(docId: string, ownerUid: string): Promise<IndexedDocument | null> {
  assertProductionDatabase();
  if (!DOC_ID_PATTERN.test(docId)) return null;

  const cached = docReadCache.get(docId);
  if (cached && cached.ownerUid === ownerUid) {
    return cached;
  }

  if (isMongoReady()) {
    const raw = await IndexedDocumentModel.findOne({ docId, ownerUid }).lean();
    if (!raw) return null;
    const hydrated = hydrateDocument({
      docId: String(raw.docId),
      ownerUid: String(raw.ownerUid),
      title: String(raw.title),
      totalChars: Number(raw.totalChars || 0),
      chunkCount: Number(raw.chunkCount || (raw.chunks || []).length),
      chunks: (raw.chunks || []) as StoredChunk[],
      embeddingEngine: raw.embeddingEngine,
      analysis: raw.analysis ?? null,
      createdAt: Number(raw.createdAt || Date.now()),
      updatedAt: Number(raw.updatedAt || raw.createdAt || Date.now()),
    });
    cacheIndexedDoc(hydrated);
    return hydrated;
  }

  const localRaw = devLocalStore.documents[docId];
  if (!localRaw || localRaw.ownerUid !== ownerUid) return null;
  const hydrated = hydrateDocument(localRaw);
  cacheIndexedDoc(hydrated);
  return hydrated;
}

async function saveDocumentAnalysis(docId: string, ownerUid: string, analysis: any): Promise<void> {
  assertProductionDatabase();
  const now = Date.now();
  if (isMongoReady()) {
    await IndexedDocumentModel.updateOne(
      { docId, ownerUid },
      { $set: { analysis, updatedAt: now } }
    );
  } else if (devLocalStore.documents[docId]?.ownerUid === ownerUid) {
    devLocalStore.documents[docId].analysis = analysis;
    devLocalStore.documents[docId].updatedAt = now;
    persistDevLocalStore();
  }
  const cached = docReadCache.get(docId);
  if (cached && cached.ownerUid === ownerUid) {
    cached.analysis = analysis;
    cached.updatedAt = now;
  }
}

async function listUserIndexedDocuments(ownerUid: string): Promise<IndexedDocumentSummary[]> {
  assertProductionDatabase();
  if (isMongoReady()) {
    const docs = await IndexedDocumentModel.find(
      { ownerUid },
      { chunks: 0 }
    )
      .sort({ createdAt: -1 })
      .limit(MAX_DOCS_PER_USER)
      .lean();
    return docs.map((d: any) => ({
      docId: String(d.docId),
      title: String(d.title),
      chunkCount: Number(d.chunkCount || 0),
      totalChars: Number(d.totalChars || 0),
      embeddingEngine: d.embeddingEngine,
      hasAnalysis: Boolean(d.analysis),
      createdAt: Number(d.createdAt || 0),
    }));
  }

  return Object.values(devLocalStore.documents)
    .filter((d) => d.ownerUid === ownerUid)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_DOCS_PER_USER)
    .map((d) => ({
      docId: d.docId,
      title: d.title,
      chunkCount: d.chunkCount,
      totalChars: d.totalChars,
      embeddingEngine: d.embeddingEngine,
      hasAnalysis: Boolean(d.analysis),
      createdAt: d.createdAt,
    }));
}

async function deleteIndexedDocument(docId: string, ownerUid: string): Promise<boolean> {
  assertProductionDatabase();
  if (!DOC_ID_PATTERN.test(docId)) return false;

  docReadCache.delete(docId);
  if (isMongoReady()) {
    const res = await IndexedDocumentModel.deleteOne({ docId, ownerUid });
    return (res.deletedCount || 0) > 0;
  }

  if (devLocalStore.documents[docId]?.ownerUid === ownerUid) {
    delete devLocalStore.documents[docId];
    persistDevLocalStore();
    return true;
  }
  return false;
}

function splitTextIntoChunks(rawText: string, chunkSize = 800, overlap = 150, maxChunks = 120): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!normalized) return [];
  if (normalized.length <= chunkSize) return [normalized];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length && chunks.length < maxChunks) {
    let end = Math.min(normalized.length, start + chunkSize);
    if (end < normalized.length) {
      const lastParagraph = normalized.lastIndexOf('\n\n', end);
      const lastPeriod = normalized.lastIndexOf('. ', end);
      const lastHindiStop = normalized.lastIndexOf('।', end);
      const bestBreak = Math.max(lastParagraph, lastPeriod, lastHindiStop);
      if (bestBreak > start + Math.floor(chunkSize * 0.5)) {
        end = bestBreak + 1;
      }
    }
    const piece = normalized.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

function cosineSimilarity(a?: number[], b?: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function lexicalOverlapScore(queryTokens: string[], chunkTokens: string[]): number {
  if (queryTokens.length === 0 || chunkTokens.length === 0) return 0;
  const chunkSet = new Set(chunkTokens);
  let hits = 0;
  for (const qt of queryTokens) {
    if (chunkSet.has(qt)) hits += 1;
  }
  return hits / Math.sqrt(queryTokens.length * Math.min(chunkSet.size, 80));
}

async function embedTextsWithGemini(texts: string[]): Promise<number[][] | null> {
  if (texts.length === 0) return [];
  try {
    const ai = getServerAI();
    const vectors: number[][] = [];
    const batchSize = 20;
    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const resp = await ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: batch,
      });
      const embeddings = resp.embeddings || [];
      for (const emb of embeddings) {
        vectors.push(Array.isArray(emb.values) ? emb.values : []);
      }
    }
    if (vectors.length === texts.length && vectors[0]?.length > 0) {
      return vectors;
    }
  } catch (err: any) {
    console.warn('[DocuMind RAG] Embedding unavailable, falling back to lexical retrieval:', err?.message || err);
  }
  return null;
}

async function retrieveTopChunks(
  doc: IndexedDocument,
  query: string,
  topK = 4
): Promise<IndexedChunk[]> {
  const queryTokens = tokenizeForRetrieval(query);
  let queryVector: number[] | undefined;

  if (doc.embeddingEngine === 'gemini-embedding-2') {
    const emb = await embedTextsWithGemini([query]);
    if (emb && emb[0] && emb[0].length > 0) {
      queryVector = emb[0];
    }
  }

  const scored = doc.chunks.map((chunk) => {
    const vecScore = queryVector && chunk.embedding ? cosineSimilarity(queryVector, chunk.embedding) : 0;
    const lexScore = lexicalOverlapScore(queryTokens, chunk.tokens);
    const combined = queryVector ? vecScore * 0.78 + lexScore * 0.22 : lexScore;
    return { chunk, score: combined };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.min(topK, doc.chunks.length)).map((s) => s.chunk);
}

// --- Express App & Middleware ---
const app = express();
app.set('trust proxy', 1);

const allowedOrigins = new Set<string>(
  [
    'https://edusphere-ai.com',
    'https://www.edusphere-ai.com',
    process.env.APP_URL,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
    ...(!isProduction ? ['http://localhost:3000', 'http://127.0.0.1:3000'] : []),
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((v) => v.trim().replace(/\/$/, ''))
);

const isAllowedOrigin = (origin?: string): boolean => {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, '');
  if (allowedOrigins.has(normalized)) return true;
  if (!isProduction && /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(normalized)) {
    return true;
  }
  return false;
};

app.use(
  '/api',
  cors((req, callback) => {
    const origin = req.headers.origin;
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();

    const isSameHost = (() => {
      if (!origin || !forwardedHost) return false;
      try {
        return new URL(origin).host.toLowerCase() === forwardedHost;
      } catch {
        return false;
      }
    })();

    if (!origin || isSameHost || isAllowedOrigin(origin)) {
      callback(null, {
        origin: true,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    } else {
      callback(null, { origin: false });
    }
  })
);

// Preserve rawBody for Razorpay webhook HMAC verification
app.use(
  express.json({
    limit: '10mb',
    verify: (req: any, _res, buf) => {
      if (req.originalUrl === '/api/payments/webhook') {
        req.rawBody = buf.toString('utf8');
      }
    },
  })
);

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a moment and try again.' },
});

const adminRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many admin requests. Please slow down.' },
});

interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  body: any;
  rawBody?: string;
  params: Record<string, string>;
  query: Record<string, any>;
  authUser?: VerifiedAuthUser;
  userPlan?: PlanTier;
  dailyUsage?: { used: number; limit: number; resetsAt: string };
  dailyPdfUsage?: { used: number; limit: number; resetsAt: string };
}

const authenticateRequest = async (
  req: AuthenticatedRequest,
  res: any,
  next: () => void
) => {
  const rawAuth = req.headers.authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
  }
  try {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified.email_verified && !verified.phone_number) {
      return res.status(403).json({ error: 'Verified email or phone OTP session required.' });
    }
    req.authUser = verified;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

const requireAdmin = (
  req: AuthenticatedRequest,
  res: any,
  next: () => void
) => {
  if (!req.authUser || !req.authUser.isAdmin) {
    return res
      .status(403)
      .json({ error: 'Admin privileges required (Firebase admin custom claim missing).' });
  }
  return next();
};

const enforceDailyQuota = async (
  req: AuthenticatedRequest,
  res: any,
  next: () => void
) => {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  try {
    const { dateKey, resetsAt } = getISTDateKey();
    const { plan } = await getUserPlan(
      req.authUser.uid,
      req.authUser.email_verified ? req.authUser.email : ''
    );
    req.userPlan = plan;

    if (req.authUser.isAdmin) {
      req.dailyUsage = { used: 0, limit: 999999, resetsAt };
      return next();
    }

    const limit = PLAN_CATALOG[plan].dailyLimit;
    const reservation = await tryConsumeDailyQuota(req.authUser.uid, dateKey, 'count', limit);

    if (!reservation.allowed) {
      return res.status(429).json({
        error:
          plan === 'free'
            ? `Aaj ki free limit (${limit}/${limit} doubts) poori ho gayi hai. Unlimited padhai ke liye Plus (₹199/mo) ya Pro (₹499/mo) par upgrade karein.`
            : `Daily fair-use limit (${limit}/${limit}) reached for your ${plan.toUpperCase()} plan. Resets at midnight IST.`,
        code: 'DAILY_LIMIT_EXCEEDED',
        plan,
        used: reservation.used,
        limit,
        resetsAt,
      });
    }

    req.dailyUsage = { used: reservation.used, limit, resetsAt };
    return next();
  } catch (err: any) {
    console.error('[Quota] Persistent store error:', err?.message || err);
    return res.status(503).json({ error: 'Usage service temporarily unavailable. Please retry shortly.' });
  }
};

const enforcePdfIndexQuota = async (
  req: AuthenticatedRequest,
  res: any,
  next: () => void
) => {
  if (!req.authUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  try {
    const { dateKey, resetsAt } = getISTDateKey();
    const { plan } = await getUserPlan(
      req.authUser.uid,
      req.authUser.email_verified ? req.authUser.email : ''
    );
    req.userPlan = plan;

    if (req.authUser.isAdmin) {
      req.dailyPdfUsage = { used: 0, limit: 999999, resetsAt };
      return next();
    }

    const limit = PLAN_CATALOG[plan].dailyPdfIndexLimit;
    const reservation = await tryConsumeDailyQuota(req.authUser.uid, dateKey, 'pdfIndexCount', limit);

    if (!reservation.allowed) {
      return res.status(429).json({
        error:
          plan === 'free'
            ? `Aaj ki free PDF upload limit (${limit}/${limit} PDFs) poori ho gayi hai. Zyada NCERT PDFs index karne ke liye Plus (₹199/mo) ya Pro (₹499/mo) par upgrade karein.`
            : `Daily PDF indexing limit (${limit}/${limit} PDFs) reached for your ${plan.toUpperCase()} plan. Resets at midnight IST.`,
        code: 'PDF_INDEX_LIMIT_EXCEEDED',
        plan,
        used: reservation.used,
        limit,
        resetsAt,
      });
    }

    req.dailyPdfUsage = { used: reservation.used, limit, resetsAt };
    return next();
  } catch (err: any) {
    console.error('[PDF Quota] Persistent store error:', err?.message || err);
    return res.status(503).json({ error: 'Usage service temporarily unavailable. Please retry shortly.' });
  }
};

// --- Auth, Progress & Usage Info Endpoints ---
app.get('/api/auth/me', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const [{ plan, expiresAt }, progress] = await Promise.all([
      getUserPlan(uid, req.authUser?.email_verified ? req.authUser.email : ''),
      getUserProgressRecord(uid),
    ]);
    return res.json({
      uid,
      email: req.authUser?.email,
      phone_number: req.authUser?.phone_number,
      isAdmin: Boolean(req.authUser?.isAdmin),
      plan,
      planExpiresAt: expiresAt,
      points: progress.points,
      streak: progress.streak,
      badges: progress.badges,
    });
  } catch {
    return res.status(503).json({ error: 'Database temporarily unavailable.' });
  }
});

// Server-authoritative XP award endpoint (bounded per event and per day)
app.post('/api/progress/xp', aiRateLimiter, authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const rawAmount = Number(req.body?.amount);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      return res.status(400).json({ error: 'Valid positive XP amount is required.' });
    }
    const result = await awardUserProgressXp(uid, rawAmount);
    return res.json(result);
  } catch (err: any) {
    console.error('[Progress XP] Error:', err?.message || err);
    return res.status(503).json({ error: 'Could not update learning progress right now.' });
  }
});

app.get('/api/usage/me', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const isAdmin = Boolean(req.authUser?.isAdmin);
    const { plan, expiresAt } = await getUserPlan(
      uid,
      req.authUser?.email_verified ? req.authUser.email : ''
    );
    const { dateKey, resetsAt } = getISTDateKey();
    const { aiCount: used, pdfIndexCount: pdfIndexUsed } = await getDailyUsageCounts(uid, dateKey);
    const limit = isAdmin ? 999999 : PLAN_CATALOG[plan].dailyLimit;
    const pdfIndexLimit = isAdmin ? 999999 : PLAN_CATALOG[plan].dailyPdfIndexLimit;
    const allowedModels =
      isAdmin || PLAN_CATALOG[plan].allowFlagshipModel
        ? [FAST_MODEL, FLAGSHIP_MODEL]
        : [FAST_MODEL];

    return res.json({
      plan,
      planExpiresAt: expiresAt,
      isAdmin,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      pdfIndexUsed,
      pdfIndexLimit,
      pdfIndexRemaining: Math.max(0, pdfIndexLimit - pdfIndexUsed),
      resetsAt,
      defaultModel: FAST_MODEL,
      allowedModels,
    });
  } catch {
    return res.status(503).json({ error: 'Usage database temporarily unavailable.' });
  }
});

// --- Health Check ---
app.get('/api/health', (_req, res) => {
  if (isProduction && !isMongoReady()) {
    return res.status(503).json({
      status: 'degraded',
      service: 'edusphere-ai',
      storage: 'mongodb-disconnected',
    });
  }
  return res.json({
    status: 'ok',
    service: 'edusphere-ai',
    defaultModel: FAST_MODEL,
    storage: isMongoReady() ? 'mongodb' : 'dev-local-fallback',
  });
});

// --- Razorpay Payment & Subscription Endpoints ---
app.get('/api/payments/config', (_req, res) => {
  const configured = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
  return res.json({
    configured,
    keyId: configured ? RAZORPAY_KEY_ID : null,
    plans: [PLAN_CATALOG.free, PLAN_CATALOG.plus, PLAN_CATALOG.pro],
  });
});

app.post('/api/payments/create-order', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    assertProductionDatabase();
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      return res.status(503).json({
        error:
          'Razorpay payment gateway is not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets.',
        code: 'GATEWAY_NOT_CONFIGURED',
      });
    }

    const rawPlan = String(req.body?.planId || '').toLowerCase();
    if (rawPlan !== 'plus' && rawPlan !== 'pro') {
      return res.status(400).json({ error: 'Invalid subscription plan selected.' });
    }
    const planSpec = PLAN_CATALOG[rawPlan];
    const uid = req.authUser!.uid;
    const receipt = `edu_${rawPlan}_${uid.slice(0, 8)}_${Date.now().toString(36)}`;

    const basicAuth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: planSpec.amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          uid,
          planId: rawPlan,
          email: req.authUser?.email || '',
        },
      }),
    });

    if (!rzpResp.ok) {
      const errBody = await rzpResp.text();
      console.error('[Razorpay CreateOrder] Failed:', rzpResp.status, errBody);
      return res.status(502).json({ error: 'Could not initialize Razorpay order. Please try again.' });
    }

    const orderData = (await rzpResp.json()) as { id: string; amount: number; currency: string };

    if (isMongoReady()) {
      await PaymentOrderModel.create({
        orderId: orderData.id,
        uid,
        planId: rawPlan,
        amountPaise: planSpec.amountPaise,
        status: 'created',
        fulfilled: false,
        fulfillmentStatus: 'pending',
      });
    } else {
      devLocalStore.orders[orderData.id] = {
        uid,
        planId: rawPlan,
        amountPaise: planSpec.amountPaise,
        status: 'created',
        fulfilled: false,
        fulfillmentStatus: 'pending',
        webhookEventIds: [],
      };
      persistDevLocalStore();
    }

    return res.json({
      orderId: orderData.id,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId: RAZORPAY_KEY_ID,
      planId: rawPlan,
      planName: planSpec.name,
    });
  } catch (err: any) {
    console.error('[Payments CreateOrder] Error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to start checkout right now.' });
  }
});

app.post('/api/payments/verify', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    assertProductionDatabase();
    if (!RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ error: 'Payment gateway not configured.' });
    }

    const orderId = String(req.body?.razorpay_order_id || '').trim();
    const paymentId = String(req.body?.razorpay_payment_id || '').trim();
    const signature = String(req.body?.razorpay_signature || '').trim();

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ error: 'Missing Razorpay verification fields.' });
    }

    const expectedSig = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const uid = req.authUser!.uid;
    let planId: 'plus' | 'pro' | null = null;

    if (isMongoReady()) {
      const orderDoc = await PaymentOrderModel.findOne({ orderId, uid }).lean();
      if (!orderDoc) {
        return res.status(404).json({ error: 'Order record not found for your account.' });
      }
      planId = orderDoc.planId as 'plus' | 'pro';
    } else {
      const localOrder = devLocalStore.orders[orderId];
      if (!localOrder || localOrder.uid !== uid) {
        return res.status(404).json({ error: 'Order record not found for your account.' });
      }
      planId = localOrder.planId;
    }

    const activated = await fulfillOrderIdempotently({
      orderId,
      paymentId,
      uid,
      planId,
    });

    return res.json({
      verified: true,
      plan: activated.plan,
      expiresAt: activated.expiresAt,
      alreadyProcessed: activated.alreadyProcessed,
    });
  } catch (err: any) {
    console.error('[Payments Verify] Error:', err?.message || err);
    return res.status(500).json({ error: 'Payment verification failed.' });
  }
});

app.post('/api/payments/webhook', async (req: AuthenticatedRequest, res) => {
  try {
    assertProductionDatabase();
    if (!RAZORPAY_WEBHOOK_SECRET) {
      return res.status(503).json({ error: 'Webhook secret not configured.' });
    }
    const sigHeader = String(req.headers['x-razorpay-signature'] || '');
    const eventId = String(req.headers['x-razorpay-event-id'] || '').trim();
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const expected = crypto
      .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    const a = Buffer.from(sigHeader, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const event = String(req.body?.event || '');
    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = req.body?.payload?.payment?.entity || {};
      const orderEntity = req.body?.payload?.order?.entity || {};
      const orderId = String(paymentEntity?.order_id || orderEntity?.id || '').trim();
      const paymentId = String(paymentEntity?.id || '').trim();
      const amountPaise = Number(paymentEntity?.amount ?? orderEntity?.amount ?? 0);
      const currency = String(paymentEntity?.currency || orderEntity?.currency || '').toUpperCase();

      if (!orderId || !paymentId) {
        return res.json({ received: true, ignored: 'missing_ids' });
      }

      // Prefer server-recorded order metadata when available
      let resolvedUid = String(paymentEntity?.notes?.uid || orderEntity?.notes?.uid || '').trim();
      let resolvedPlan = String(paymentEntity?.notes?.planId || orderEntity?.notes?.planId || '')
        .trim()
        .toLowerCase();

      if (isMongoReady()) {
        const existingOrder = await PaymentOrderModel.findOne({ orderId }).lean();
        if (existingOrder) {
          resolvedUid = String(existingOrder.uid);
          resolvedPlan = String(existingOrder.planId);
        }
      } else if (devLocalStore.orders[orderId]) {
        resolvedUid = devLocalStore.orders[orderId].uid;
        resolvedPlan = devLocalStore.orders[orderId].planId;
      }

      if (resolvedUid && (resolvedPlan === 'plus' || resolvedPlan === 'pro')) {
        const expectedAmount = PLAN_CATALOG[resolvedPlan].amountPaise;
        if (currency !== 'INR' || amountPaise < expectedAmount) {
          console.warn(
            `[Razorpay Webhook] Amount/currency mismatch for ${orderId}: got ${amountPaise} ${currency}, expected >= ${expectedAmount} INR`
          );
          return res.status(400).json({ error: 'Payment amount or currency mismatch.' });
        }

        const result = await fulfillOrderIdempotently({
          orderId,
          paymentId,
          uid: resolvedUid,
          planId: resolvedPlan,
          eventId,
        });
        return res.json({
          received: true,
          alreadyProcessed: result.alreadyProcessed,
          plan: result.plan,
          expiresAt: result.expiresAt,
        });
      }
    }

    return res.json({ received: true });
  } catch (err: any) {
    console.error('[Razorpay Webhook] Error:', err?.message || err);
    return res.status(500).json({ error: 'Webhook processing error.' });
  }
});

// --- DocuMind Persistent Library & Vector RAG Endpoints (Never Sends Full PDFs to LLM) ---
const validateDocuMindIndexInput = (
  req: AuthenticatedRequest,
  res: any,
  next: () => void
) => {
  const rawText = String(req.body?.text || '').trim();
  if (rawText.length < 40) {
    return res.status(400).json({ error: 'Please provide at least 40 characters of PDF or notes text.' });
  }
  return next();
};

app.get('/api/documind/documents', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const documents = await listUserIndexedDocuments(uid);
    return res.json({ documents });
  } catch (error: any) {
    console.error('[DocuMind Library List] Error:', error?.message || error);
    return res.status(503).json({ error: 'Could not load your saved PDF library right now.' });
  }
});

app.get('/api/documind/documents/:docId', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const docId = String(req.params.docId || '').trim();
    const doc = await loadIndexedDocument(docId, uid);
    if (!doc) {
      return res.status(404).json({ error: 'Saved document not found.' });
    }
    return res.json({
      document: {
        docId: doc.docId,
        title: doc.title,
        chunkCount: doc.chunkCount,
        totalChars: doc.totalChars,
        embeddingEngine: doc.embeddingEngine,
        createdAt: doc.createdAt,
      },
      analysis: doc.analysis || null,
    });
  } catch (error: any) {
    console.error('[DocuMind Library Get] Error:', error?.message || error);
    return res.status(503).json({ error: 'Could not open saved document.' });
  }
});

app.delete('/api/documind/documents/:docId', authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const docId = String(req.params.docId || '').trim();
    const deleted = await deleteIndexedDocument(docId, uid);
    if (!deleted) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    return res.json({ deleted: true, docId });
  } catch (error: any) {
    console.error('[DocuMind Library Delete] Error:', error?.message || error);
    return res.status(503).json({ error: 'Could not delete saved document.' });
  }
});

app.post(
  '/api/documind/index',
  aiRateLimiter,
  authenticateRequest,
  validateDocuMindIndexInput,
  enforcePdfIndexQuota,
  async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const rawText = String(req.body?.text || '').trim();
      const title = String(req.body?.title || 'NCERT Chapter Notes').trim().slice(0, 140);

      // Cap raw document text at 120,000 chars (~60 NCERT pages) to prevent denial-of-wallet
      const boundedText = rawText.slice(0, 120_000);
      const rawChunks = splitTextIntoChunks(boundedText, 800, 150, 120);
      if (rawChunks.length === 0) {
        return res.status(400).json({ error: 'Could not extract readable text chunks from document.' });
      }

      const vectors = await embedTextsWithGemini(rawChunks);
      const embeddingEngine: 'gemini-embedding-2' | 'lexical-bm25' = vectors
        ? 'gemini-embedding-2'
        : 'lexical-bm25';

      const chunks: IndexedChunk[] = rawChunks.map((text, index) => ({
        index,
        text,
        embedding: vectors ? vectors[index] : undefined,
        tokens: tokenizeForRetrieval(text),
      }));

      const now = Date.now();
      const docId = `doc_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await saveIndexedDocument({
        docId,
        ownerUid: uid,
        title,
        totalChars: boundedText.length,
        chunkCount: chunks.length,
        chunks,
        embeddingEngine,
        analysis: null,
        createdAt: now,
        updatedAt: now,
      });

      return res.json({
        docId,
        title,
        chunkCount: chunks.length,
        totalChars: boundedText.length,
        embeddingEngine,
        createdAt: now,
        pdfUsage: req.dailyPdfUsage,
      });
    } catch (error: any) {
      console.error('[DocuMind Index] Error:', error?.message || error);
      return res.status(503).json({ error: 'Failed to index document chunks. Please try again.' });
    }
  }
);

app.post(
  '/api/documind/query',
  aiRateLimiter,
  authenticateRequest,
  enforceDailyQuota,
  async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const docId = String(req.body?.docId || '').trim();
      const question = String(req.body?.question || '').trim().slice(0, 1000);
      const language = req.body?.language === 'hi' ? 'Hindi (Devanagari script with accurate English NCERT terms in brackets)' : 'English';

      if (!docId || !question) {
        return res.status(400).json({ error: 'Document ID and question are required.' });
      }

      const doc = await loadIndexedDocument(docId, uid);
      if (!doc) {
        return res.status(404).json({ error: 'Saved PDF not found in your library. Please select or upload a PDF.' });
      }

      const topChunks = await retrieveTopChunks(doc, question, 4);

      // Resolve real PDF page numbers from [Page N] markers across chunks
      const findPageForChunk = (chunkIdx: number): number | undefined => {
        for (let i = chunkIdx; i >= 0; i--) {
          const text = doc.chunks[i]?.text || '';
          const matches = [...text.matchAll(/\[Page\s+(\d+)\]/gi)];
          if (matches.length > 0) {
            const last = matches[matches.length - 1];
            const num = parseInt(last[1], 10);
            if (Number.isFinite(num) && num > 0) return num;
          }
        }
        return undefined;
      };

      const citations = topChunks.map((c) => {
        const page = findPageForChunk(c.index);
        const snippet = c.text.replace(/\[Page\s+\d+\]/gi, '').trim().slice(0, 140);
        return {
          chunkIndex: c.index + 1,
          ...(page ? { page } : {}),
          snippet,
        };
      });
      const citedPages = Array.from(
        new Set(citations.map((c) => c.page).filter((p): p is number => typeof p === 'number'))
      ).sort((a, b) => a - b);

      const contextBlock = topChunks
        .map((c) => {
          const p = findPageForChunk(c.index);
          const tag = p ? `[Page ${p} · Chunk ${c.index + 1}/${doc.chunks.length}]` : `[Chunk ${c.index + 1}/${doc.chunks.length}]`;
          return `${tag}\n${c.text}`;
        })
        .join('\n\n---\n\n');

      const { model: targetModel, downgraded } = resolveApprovedModel(
        req.body?.model,
        req.userPlan || 'free',
        Boolean(req.authUser?.isAdmin)
      );

      const ai = getServerAI();
      const prompt = `You are EduSphere DocuMind NCERT Tutor for Class 9-12 students.
Answer the student's question STRICTLY from the retrieved document chunks below.
When referencing facts or formulas, mention the page number if present (e.g. Page 14).
If the answer is not in the retrieved chunks, clearly say so instead of making up facts.
Format all math and physics formulas using LaTeX ($...$ for inline and $$...$$ for display equations).
Respond in ${language}.

RETRIEVED DOCUMENT EXCERPTS (${topChunks.length} of ${doc.chunks.length} chunks from "${doc.title}"):
${contextBlock}

STUDENT QUESTION:
${question}`;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents: prompt,
      });

      const charsSent = contextBlock.length;
      const tokenSavingsPct =
        doc.totalChars > charsSent
          ? Math.round(((doc.totalChars - charsSent) / doc.totalChars) * 100)
          : 0;

      return res.json({
        answer: response.text || '',
        retrievedChunkIndices: topChunks.map((c) => c.index + 1),
        citedPages,
        citations,
        totalChunks: doc.chunks.length,
        charsSent,
        totalDocChars: doc.totalChars,
        tokenSavingsPct,
        embeddingEngine: doc.embeddingEngine,
        model: targetModel,
        downgraded,
        usage: req.dailyUsage,
      });
    } catch (error: any) {
      console.error('[DocuMind Query] Error:', error?.message || error);
      return res.status(503).json({ error: 'Could not answer from document right now. Please retry.' });
    }
  }
);

app.post('/api/feedback', aiRateLimiter, authenticateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const source = req.body?.source === 'documind' ? 'documind' : 'doubt-chat';
    const rating = req.body?.rating === 'up' ? 'up' : req.body?.rating === 'down' ? 'down' : null;
    const messageId = String(req.body?.messageId || '').trim().slice(0, 120);
    const docId = typeof req.body?.docId === 'string' ? req.body.docId.trim().slice(0, 80) : undefined;
    const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 300) : undefined;

    if (!rating || !messageId) {
      return res.status(400).json({ error: 'Valid rating (up/down) and messageId are required.' });
    }

    if (isMongoReady()) {
      await AnswerFeedbackModel.findOneAndUpdate(
        { uid, messageId },
        { $set: { uid, source, rating, messageId, docId, question, createdAt: new Date() } },
        { upsert: true }
      );
    }

    return res.json({ saved: true, rating, messageId });
  } catch (error: any) {
    console.error('[Answer Feedback] Error:', error?.message || error);
    return res.status(500).json({ error: 'Could not save feedback.' });
  }
});

app.post(
  '/api/documind/analyze',
  aiRateLimiter,
  authenticateRequest,
  enforceDailyQuota,
  async (req: AuthenticatedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const docId = String(req.body?.docId || '').trim();
      const language = req.body?.language === 'hi' ? 'Hindi (Devanagari script)' : 'English';

      const doc = await loadIndexedDocument(docId, uid);
      if (!doc) {
        return res.status(404).json({ error: 'Indexed document not found. Please upload again.' });
      }

      // Select up to 6 evenly spaced representative chunks (~4,800 chars max) instead of dumping the whole PDF
      const maxSample = Math.min(6, doc.chunks.length);
      const selected: IndexedChunk[] = [];
      for (let i = 0; i < maxSample; i++) {
        const idx = Math.floor((i * (doc.chunks.length - 1)) / Math.max(1, maxSample - 1));
        const candidate = doc.chunks[idx];
        if (candidate && !selected.includes(candidate)) {
          selected.push(candidate);
        }
      }

      const contextBlock = selected
        .map((c) => `[Section ${c.index + 1}/${doc.chunks.length}]\n${c.text}`)
        .join('\n\n---\n\n');

      const { model: targetModel, downgraded } = resolveApprovedModel(
        req.body?.model,
        req.userPlan || 'free',
        Boolean(req.authUser?.isAdmin)
      );

      const ai = getServerAI();
      const prompt = `Analyze these representative excerpts from "${doc.title}" for a Class 9-12 Board & JEE/NEET Foundation student.
Use LaTeX ($...$ / $$...$$) for mathematical or physics formulas.
Respond strictly in ${language}.
Return ONLY valid JSON with:
{
  "title": "short chapter title",
  "summary": "clear structured executive summary in Markdown",
  "keyPoints": ["5-7 concise exam-ready bullet points with formulas where relevant"],
  "quiz": [
    {
      "question": "board-style MCQ question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "rationale": "concise step-by-step explanation"
    }
  ]
}

DOCUMENT EXCERPTS (${selected.length} of ${doc.chunks.length} chunks):
${contextBlock}`;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      const raw = (response.text || '{}').replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(raw);

      const analysis = {
        id: docId,
        title: parsed.title || doc.title,
        summary: parsed.summary || '',
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        quiz: Array.isArray(parsed.quiz) ? parsed.quiz : [],
        timestamp: Date.now(),
      };

      await saveDocumentAnalysis(docId, uid, analysis);

      return res.json({
        analysis,
        retrievalStats: {
          sampledChunks: selected.length,
          totalChunks: doc.chunks.length,
          charsSent: contextBlock.length,
          totalDocChars: doc.totalChars,
          embeddingEngine: doc.embeddingEngine,
        },
        model: targetModel,
        downgraded,
        usage: req.dailyUsage,
      });
    } catch (error: any) {
      console.error('[DocuMind Analyze] Error:', error?.message || error);
      return res.status(503).json({ error: 'Document analysis failed. Please try again.' });
    }
  }
);

// --- Server-Side AI Proxy Endpoints (Authenticated + Daily Quota + Model Tier Gate) ---
app.post(
  '/api/ai/generate',
  aiRateLimiter,
  authenticateRequest,
  enforceDailyQuota,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { contents, model, config } = req.body || {};
      if (!contents) {
        return res.status(400).json({ error: 'Missing contents payload' });
      }

      const ai = getServerAI();
      const { model: targetModel, downgraded } = resolveApprovedModel(
        model,
        req.userPlan || 'free',
        Boolean(req.authUser?.isAdmin)
      );
      const cleanConfig = sanitizeGenerationConfig(config, targetModel);

      try {
        const response = await ai.models.generateContent({
          model: targetModel,
          contents,
          ...(cleanConfig ? { config: cleanConfig } : {}),
        });
        return res.json({
          text: response.text || '',
          candidates: response.candidates || [],
          model: targetModel,
          downgraded,
          fallbackTriggered: false,
          usage: req.dailyUsage,
        });
      } catch (primaryErr: any) {
        // Only fall downward from flagship to fast model — never silently upgrade cost
        if (targetModel === FLAGSHIP_MODEL) {
          console.warn(
            `[AI Model Fallback] ${FLAGSHIP_MODEL} failed (${primaryErr?.message || primaryErr}); falling back to ${FAST_MODEL}.`
          );
          const fallbackConfig = sanitizeGenerationConfig(config, FAST_MODEL);
          const fallback = await ai.models.generateContent({
            model: FAST_MODEL,
            contents,
            ...(fallbackConfig ? { config: fallbackConfig } : {}),
          });
          return res.json({
            text: fallback.text || '',
            candidates: fallback.candidates || [],
            model: FAST_MODEL,
            downgraded,
            fallbackTriggered: true,
            usage: req.dailyUsage,
          });
        }
        throw primaryErr;
      }
    } catch (error: any) {
      console.error('[AI Generate] Error:', error?.message || error);
      return res.status(503).json({ error: 'AI generation is temporarily unavailable. Please try again.' });
    }
  }
);

app.post(
  '/api/ai/stream',
  aiRateLimiter,
  authenticateRequest,
  enforceDailyQuota,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { contents, model, config } = req.body || {};
      if (!contents) {
        return res.status(400).json({ error: 'Missing contents payload' });
      }

      const ai = getServerAI();
      const { model: targetModel } = resolveApprovedModel(
        model,
        req.userPlan || 'free',
        Boolean(req.authUser?.isAdmin)
      );

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const streamModel = async (m: string) => {
        const responseStream = await ai.models.generateContentStream({
          model: m,
          contents,
          ...(sanitizeGenerationConfig(config, m) ? { config: sanitizeGenerationConfig(config, m) } : {}),
        });
        for await (const chunk of responseStream) {
          if (chunk.text) {
            res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
          }
        }
      };

      try {
        await streamModel(targetModel);
      } catch (primaryErr: any) {
        if (targetModel === FLAGSHIP_MODEL) {
          console.warn(
            `[AI Stream Fallback] ${FLAGSHIP_MODEL} failed (${primaryErr?.message || primaryErr}); falling back to ${FAST_MODEL}.`
          );
          await streamModel(FAST_MODEL);
        } else {
          throw primaryErr;
        }
      }

      res.write('data: [DONE]\n\n');
      return res.end();
    } catch (error: any) {
      console.error('[AI Stream] Error:', error?.message || error);
      if (!res.headersSent) {
        return res.status(503).json({ error: 'AI stream failed. Please retry.' });
      }
      res.write(`data: ${JSON.stringify({ error: 'Stream interrupted' })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }
  }
);

// Server-side Exam Question Generator (economical FAST_MODEL default + daily quota)
app.post(
  '/api/ai/exam-questions',
  aiRateLimiter,
  authenticateRequest,
  enforceDailyQuota,
  async (req: AuthenticatedRequest, res) => {
    try {
      const subject = String(req.body?.subject || 'General Studies').slice(0, 100);
      const level = String(req.body?.level || 'Class 12').slice(0, 80);
      const language = req.body?.language === 'hi' ? 'Hindi' : 'English';
      const count = Math.max(3, Math.min(20, Number(req.body?.count) || 8));

      const ai = getServerAI();
      const { model: targetModel } = resolveApprovedModel(
        req.body?.model,
        req.userPlan || 'free',
        Boolean(req.authUser?.isAdmin)
      );

      const prompt = `Generate ${count} rigorous exam-style practice questions for subject "${subject}" at level "${level}" in ${language}.
Use LaTeX ($...$ or $$...$$) for mathematical and physics formulas.
Include a mix of MCQ, 2-Mark, and 5-Mark questions.
Return ONLY a valid JSON array where each item has:
- "id": unique string
- "type": "MCQ" | "2-Mark" | "5-Mark"
- "question": string
- "answer": complete concise ideal answer string
- "hints": array of 2 short hint strings`;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const raw = (response.text || '[]').replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(raw);
      return res.json({
        questions: Array.isArray(parsed) ? parsed : [],
        model: targetModel,
        usage: req.dailyUsage,
      });
    } catch (error: any) {
      console.error('[AI Exam Questions] Error:', error?.message || error);
      return res.status(503).json({ error: 'Failed to generate exam questions.' });
    }
  }
);

// Costly Endpoint #1: Server-side Gemini TTS — STRICTLY ADMIN-ONLY
app.post(
  '/api/ai/tts',
  aiRateLimiter,
  authenticateRequest,
  requireAdmin,
  async (req: AuthenticatedRequest, res) => {
    try {
      const text = String(req.body?.text || '').trim().slice(0, 3000);
      if (!text) {
        return res.status(400).json({ error: 'Text is required for speech synthesis.' });
      }
      const rawVoice = String(req.body?.voice || 'Kore');
      const voiceName = VALID_VOICES.has(rawVoice) ? rawVoice : rawVoice === 'hi' ? 'Zephyr' : 'Kore';

      const ai = getServerAI();
      const response = await ai.models.generateContent({
        model: TTS_MODEL,
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (p: any) => p.inlineData?.data
      );
      const audioBase64 = audioPart?.inlineData?.data;
      const mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';

      if (!audioBase64) {
        return res.status(502).json({ error: 'No audio returned from speech engine.' });
      }

      return res.json({ audioBase64, mimeType, model: TTS_MODEL });
    } catch (error: any) {
      console.error('[AI TTS] Error:', error?.message || error);
      return res.status(503).json({ error: 'Audio synthesis is temporarily unavailable.' });
    }
  }
);

// Costly Endpoint #2: Visual Study Card Generator — STRICTLY ADMIN-ONLY
app.post(
  '/api/ai/image',
  aiRateLimiter,
  authenticateRequest,
  requireAdmin,
  async (req: AuthenticatedRequest, res) => {
    try {
      const prompt = String(req.body?.prompt || 'Educational Diagram').slice(0, 140);
      const style = typeof req.body?.style === 'string' ? req.body.style : 'diagram';
      const aspectRatio = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : '16:9';

      const card = buildVisualStudyCardSvg(prompt, style, aspectRatio);
      const dataUrl = `data:image/svg+xml;base64,${Buffer.from(card.svg, 'utf8').toString('base64')}`;
      return res.json({
        imageUrl: dataUrl,
        kind: 'study_card',
        style: card.style,
        aspectRatio: card.aspectRatio,
        width: card.width,
        height: card.height,
      });
    } catch {
      return res.status(500).json({ error: 'Visual study card generation failed.' });
    }
  }
);

// --- Server-Side Scheduled Educational Feed (Admin/Background Only, Never Client-Driven) ---
let cachedNewsFeed: any[] = [];
let cachedAutoQuizzes: any[] = [];
let lastFeedUpdate = 0;

app.get('/api/news', authenticateRequest, (_req, res) => {
  res.json({ news: cachedNewsFeed, lastUpdated: lastFeedUpdate });
});

app.get('/api/quizzes', authenticateRequest, (_req, res) => {
  res.json({ quizzes: cachedAutoQuizzes, lastUpdated: lastFeedUpdate });
});

// --- Admin Routes (Strictly Authenticated + Verified Admin Role Only) ---
app.get('/api/admin/models/verify', adminRateLimiter, authenticateRequest, requireAdmin, async (_req, res) => {
  const modelsToCheck = [
    { role: 'default_fast', id: FAST_MODEL, checkType: 'generate' },
    { role: 'paid_flagship', id: FLAGSHIP_MODEL, checkType: 'generate' },
    { role: 'documind_embedding', id: EMBEDDING_MODEL, checkType: 'embed' },
    { role: 'admin_tts', id: TTS_MODEL, checkType: 'registry' },
    { role: 'admin_live_voice', id: LIVE_MODEL, checkType: 'registry' },
  ];

  const results: Array<{ role: string; id: string; status: string; detail?: string }> = [];
  const ai = getServerAI();

  for (const item of modelsToCheck) {
    if (item.checkType === 'generate') {
      try {
        const resp = await ai.models.generateContent({
          model: item.id,
          contents: 'Reply with OK.',
        });
        results.push({ role: item.role, id: item.id, status: 'verified', detail: (resp.text || 'OK').slice(0, 30) });
      } catch (err: any) {
        results.push({ role: item.role, id: item.id, status: 'error', detail: err?.message || 'Failed' });
      }
    } else if (item.checkType === 'embed') {
      try {
        const resp = await ai.models.embedContent({
          model: item.id,
          contents: ['NCERT Physics test'],
        });
        const dims = resp.embeddings?.[0]?.values?.length || 0;
        results.push({ role: item.role, id: item.id, status: dims > 0 ? 'verified' : 'error', detail: `${dims}d vector` });
      } catch (err: any) {
        results.push({ role: item.role, id: item.id, status: 'error', detail: err?.message || 'Failed' });
      }
    } else {
      results.push({ role: item.role, id: item.id, status: 'configured_admin_only' });
    }
  }

  return res.json({ checkedAt: new Date().toISOString(), results });
});

app.get('/api/admin/users', adminRateLimiter, authenticateRequest, requireAdmin, async (_req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const users = await UserModel.find({}, { passwordHash: 0 }).sort({ joinedAt: -1 }).lean();
      return res.json(
        users.map((u: any) => ({
          id: String(u._id),
          name: u.name,
          email: u.email,
          educationLevel: u.educationLevel || 'Class 10 (Board)',
          points: u.points || 0,
          streak: u.streak || 1,
          joinedAt: u.joinedAt,
        }))
      );
    }
    return res.json(Array.from(memoryAdminUsers.values()));
  } catch {
    return res.status(500).json({ error: 'Failed to load users.' });
  }
});

app.post(
  '/api/admin/subscriptions/grant',
  adminRateLimiter,
  authenticateRequest,
  requireAdmin,
  async (req: AuthenticatedRequest, res) => {
    try {
    const normalizedGrant = normalizeAdminSubscriptionGrant(
      req.body?.email,
      req.body?.planId,
      req.body?.durationDays
    );
    if (!normalizedGrant) {
      return res.status(400).json({
        error: 'Enter a valid email, choose Plus or Pro, and select 30, 90, or 365 days.',
      });
    }
    const { email, plan, durationDays } = normalizedGrant;
      const grant = {
        email,
        grantId: crypto.randomUUID(),
        plan,
        durationDays,
        status: 'pending' as const,
        assignedBy: req.authUser!.uid,
        assignedAt: new Date(),
      };

      if (isMongoReady()) {
        await SubscriptionGrantModel.findOneAndUpdate(
          { email },
          {
            $set: grant,
            $unset: { appliedUid: 1, appliedAt: 1 },
          },
          { upsert: true, new: true, runValidators: true }
        );
      } else {
        devLocalStore.subscriptionGrants[email] = {
          ...grant,
          assignedAt: grant.assignedAt.getTime(),
        };
        persistDevLocalStore();
      }

      return res.json({
        granted: true,
        email,
        plan,
        durationDays,
        status: 'pending',
        message: 'The subscription will activate automatically when this verified email signs in.',
      });
    } catch (error: any) {
      console.error('[Admin Subscription Grant] Error:', error?.message || error);
      return res.status(503).json({ error: 'Could not save this subscription grant. Please retry.' });
    }
  }
);

app.post('/api/admin/users/:id/xp', adminRateLimiter, authenticateRequest, requireAdmin, async (req, res) => {
  try {
    const id = String(req.params.id || '');
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || Math.abs(amount) > 100000) {
      return res.status(400).json({ error: 'Invalid XP adjustment amount.' });
    }

    if (mongoose.connection.readyState === 1) {
      const updated = await UserModel.findByIdAndUpdate(
        id,
        { $inc: { points: Math.round(amount) } },
        { new: true, projection: { passwordHash: 0 } }
      );
      if (!updated) return res.status(404).json({ error: 'User not found.' });
      return res.json({ success: true, points: updated.points });
    }

    const existing = memoryAdminUsers.get(id);
    if (!existing) return res.status(404).json({ error: 'User not found.' });
    existing.points = Math.max(0, existing.points + Math.round(amount));
    memoryAdminUsers.set(id, existing);
    return res.json({ success: true, points: existing.points });
  } catch {
    return res.status(500).json({ error: 'Failed to update XP.' });
  }
});

app.post('/api/admin/users/create', adminRateLimiter, authenticateRequest, requireAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 120);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 200);
    const password = String(req.body?.password || '');
    const educationLevel = String(req.body?.educationLevel || 'Class 10 (Board)').slice(0, 80);

    if (!name || !email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid name and email are required.' });
    }
    if (password && password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const passwordHash = password ? hashPassword(password) : undefined;

    if (mongoose.connection.readyState === 1) {
      const existing = await UserModel.findOne({ email });
      if (existing) return res.status(409).json({ error: 'User with this email already exists.' });
      const created = await UserModel.create({
        name,
        email,
        ...(passwordHash ? { passwordHash } : {}),
        educationLevel,
        points: 100,
        streak: 1,
      });
      return res.status(201).json({
        id: String(created._id),
        name: created.name,
        email: created.email,
        educationLevel: created.educationLevel,
        points: created.points,
        streak: created.streak,
        joinedAt: created.joinedAt,
      });
    }

    const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
    const record: AdminManagedUser = {
      id,
      name,
      email,
      educationLevel,
      points: 100,
      streak: 1,
      joinedAt: new Date().toISOString(),
    };
    memoryAdminUsers.set(id, record);
    return res.status(201).json(record);
  } catch {
    return res.status(500).json({ error: 'Failed to create user.' });
  }
});

app.get('/api/admin/stats', adminRateLimiter, authenticateRequest, requireAdmin, async (_req, res) => {
  try {
    let totalUsers = memoryAdminUsers.size;
    let totalXP = 0;
    if (mongoose.connection.readyState === 1) {
      const users = await UserModel.find({}, { points: 1 }).lean();
      totalUsers = users.length;
      totalXP = users.reduce((acc, u: any) => acc + (u.points || 0), 0);
    } else {
      for (const u of memoryAdminUsers.values()) totalXP += u.points;
    }
    return res.json({
      totalUsers,
      totalXP,
      defaultModel: FAST_MODEL,
      flagshipModel: FLAGSHIP_MODEL,
      razorpayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load stats.' });
  }
});

const coachingRequestRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many coaching requests from this network. Please try again in 15 minutes.' },
});

const VALID_STUDENT_COUNTS = new Set(['<50', '50-150', '150-500', '500+']);
const VALID_TARGET_TRACKS = new Set([
  'Class 9-10 Board',
  'Class 11-12 Board',
  'JEE / NEET Foundation',
  'All Tracks',
]);
const VALID_COACHING_STATUSES = new Set(['new', 'contacted', 'approved']);

app.post('/api/coaching/request', coachingRequestRateLimiter, async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const contactName = typeof body.contactName === 'string' ? body.contactName.trim() : '';
    const instituteName = typeof body.instituteName === 'string' ? body.instituteName.trim() : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const studentCount = typeof body.studentCount === 'string' ? body.studentCount : '';
    const targetTrack = typeof body.targetTrack === 'string' ? body.targetTrack : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 600) : '';

    if (contactName.length < 2 || contactName.length > 80) {
      return res.status(400).json({ error: 'Valid contact name (2–80 characters) is required.' });
    }
    if (instituteName.length < 2 || instituteName.length > 120) {
      return res.status(400).json({ error: 'Valid coaching / institute name is required.' });
    }
    if (rawPhone.length < 10 || rawPhone.length > 13) {
      return res.status(400).json({ error: 'Valid 10-digit mobile / WhatsApp number is required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    if (city.length < 2 || city.length > 80) {
      return res.status(400).json({ error: 'Valid city & state are required.' });
    }
    if (!VALID_STUDENT_COUNTS.has(studentCount)) {
      return res.status(400).json({ error: 'Invalid student count band.' });
    }
    if (!VALID_TARGET_TRACKS.has(targetTrack)) {
      return res.status(400).json({ error: 'Invalid target batch track.' });
    }

    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const requestId = `EDU-B2B-${dateTag}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    if (mongoose.connection.readyState === 1) {
      await CoachingRequestModel.create({
        requestId,
        contactName,
        instituteName,
        phone: rawPhone,
        email,
        city,
        studentCount,
        targetTrack,
        notes,
        status: 'new',
      });
    } else {
      const existing = loadDevCoachingRequests();
      existing.unshift({
        requestId,
        contactName,
        instituteName,
        phone: rawPhone,
        email,
        city,
        studentCount: studentCount as StoredCoachingRequest['studentCount'],
        targetTrack: targetTrack as StoredCoachingRequest['targetTrack'],
        notes,
        status: 'new',
        createdAt,
      });
      saveDevCoachingRequests(existing.slice(0, 200));
    }

    return res.status(201).json({
      ok: true,
      requestId,
      createdAt,
    });
  } catch (err: any) {
    console.error('[CoachingRequest] Create failed:', err?.message || err);
    return res.status(500).json({ error: 'Could not save coaching request. Please retry.' });
  }
});

app.get(
  '/api/admin/coaching-requests',
  adminRateLimiter,
  authenticateRequest,
  requireAdmin,
  async (_req, res) => {
    try {
      if (mongoose.connection.readyState === 1) {
        const docs = await CoachingRequestModel.find({})
          .sort({ createdAt: -1 })
          .limit(200)
          .lean();
        return res.json(
          docs.map((d: any) => ({
            requestId: d.requestId,
            contactName: d.contactName,
            instituteName: d.instituteName,
            phone: d.phone,
            email: d.email,
            city: d.city,
            studentCount: d.studentCount,
            targetTrack: d.targetTrack,
            notes: d.notes || '',
            status: d.status || 'new',
            createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : new Date().toISOString(),
          }))
        );
      }
      return res.json(loadDevCoachingRequests());
    } catch {
      return res.status(500).json({ error: 'Failed to fetch coaching requests.' });
    }
  }
);

app.patch(
  '/api/admin/coaching-requests/:requestId',
  adminRateLimiter,
  authenticateRequest,
  requireAdmin,
  async (req, res) => {
    try {
      const requestId = String(req.params.requestId || '').trim();
      const status = typeof req.body?.status === 'string' ? req.body.status : '';
      if (!/^EDU-B2B-\d{8}-[A-F0-9]{6}$/.test(requestId) || !VALID_COACHING_STATUSES.has(status)) {
        return res.status(400).json({ error: 'Invalid requestId or status.' });
      }
      if (mongoose.connection.readyState === 1) {
        const updated = await CoachingRequestModel.findOneAndUpdate(
          { requestId },
          { $set: { status } },
          { new: true }
        ).lean();
        if (!updated) return res.status(404).json({ error: 'Coaching request not found.' });
        return res.json({ ok: true, requestId, status });
      }
      const list = loadDevCoachingRequests();
      const idx = list.findIndex((item) => item.requestId === requestId);
      if (idx === -1) return res.status(404).json({ error: 'Coaching request not found.' });
      list[idx] = { ...list[idx], status: status as StoredCoachingRequest['status'] };
      saveDevCoachingRequests(list);
      return res.json({ ok: true, requestId, status });
    } catch {
      return res.status(500).json({ error: 'Failed to update coaching request status.' });
    }
  }
);

// --- Server-Side Persistent Background Generation Queue (Survives Navigation & App Close) ---
const VALID_BG_FEATURES = new Set(['paper', 'notes', 'flashcards', 'plan', 'quiz', 'questions']);

app.post(
  '/api/jobs/start',
  aiRateLimiter,
  authenticateRequest,
  enforceDailyQuota,
  async (req, res) => {
    try {
      const uid = req.authUser?.uid;
      if (!uid) return res.status(401).json({ error: 'Authentication required.' });

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const feature = typeof body.feature === 'string' ? body.feature : '';
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
      const subtitle = typeof body.subtitle === 'string' ? body.subtitle.trim().slice(0, 280) : '';
      const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      const meta = body.meta && typeof body.meta === 'object' ? body.meta : {};

      if (!VALID_BG_FEATURES.has(feature) || !title || !prompt || prompt.length > 40000) {
        return res.status(400).json({ error: 'Valid feature, title, and prompt are required.' });
      }

      const plan: PlanTier = req.userPlan || 'free';
      const isAdmin = req.authUser?.isAdmin === true;
      const { model } = resolveApprovedModel(
        typeof body.model === 'string' ? body.model : undefined,
        plan,
        isAdmin
      );
      const safeConfig = sanitizeGenerationConfig(body.config, model);

      const now = Date.now();
      const jobId = `job_${feature}_${now}_${crypto.randomBytes(4).toString('hex')}`;
      const initialJob: StoredBackgroundJob = {
        jobId,
        userId: uid,
        feature: feature as StoredBackgroundJob['feature'],
        title,
        subtitle,
        meta,
        status: 'running',
        progress: 12,
        createdAt: now,
        updatedAt: now,
      };

      await upsertBgJob(initialJob);

      // Fire-and-forget server-side execution so closing the browser/tab never interrupts generation
      void (async () => {
        try {
          const ai = getServerAI();
          await updateBgJobFields(jobId, { progress: 30 });

          const stream = await ai.models.generateContentStream({
            model,
            contents: prompt,
            config: safeConfig,
          });

          let accumulated = '';
          let lastProgressUpdate = Date.now();
          let currentProgress = 32;

          for await (const chunk of stream) {
            const piece = chunk?.text || '';
            if (piece) {
              accumulated += piece;
              const elapsed = Date.now() - lastProgressUpdate;
              if (elapsed > 1400 && currentProgress < 92) {
                currentProgress = Math.min(92, currentProgress + 8);
                lastProgressUpdate = Date.now();
                await updateBgJobFields(jobId, { progress: currentProgress });
              }
            }
          }

          if (!accumulated.trim()) {
            await updateBgJobFields(jobId, {
              status: 'failed',
              progress: 100,
              error: 'AI returned an empty response. Please try again.',
              completedAt: Date.now(),
            });
            return;
          }

          await updateBgJobFields(jobId, {
            status: 'completed',
            progress: 100,
            resultText: accumulated,
            completedAt: Date.now(),
          });
        } catch (err: any) {
          console.error(`[BackgroundJob ${jobId}] Failed:`, err?.message || err);
          await updateBgJobFields(jobId, {
            status: 'failed',
            progress: 100,
            error:
              typeof err?.message === 'string' && err.message.length < 220
                ? err.message
                : 'Generation failed due to a temporary AI service error.',
            completedAt: Date.now(),
          });
        }
      })();

      return res.status(202).json({
        ok: true,
        job: {
          jobId: initialJob.jobId,
          feature: initialJob.feature,
          title: initialJob.title,
          subtitle: initialJob.subtitle,
          meta: initialJob.meta,
          status: initialJob.status,
          progress: initialJob.progress,
          createdAt: initialJob.createdAt,
          updatedAt: initialJob.updatedAt,
        },
      });
    } catch (err: any) {
      console.error('[BackgroundJob] Start error:', err?.message || err);
      return res.status(500).json({ error: 'Could not start background generation job.' });
    }
  }
);

app.get('/api/jobs/list', authenticateRequest, async (req, res) => {
  try {
    const uid = req.authUser?.uid;
    if (!uid) return res.status(401).json({ error: 'Authentication required.' });

    const staleCutoff = Date.now() - 8 * 60 * 1000;

    if (mongoose.connection.readyState === 1) {
      const docs = await BackgroundJobModel.find({ userId: uid })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();
      return res.json({
        jobs: docs.map((d: any) => ({
          jobId: d.jobId,
          feature: d.feature,
          title: d.title,
          subtitle: d.subtitle || '',
          meta: d.meta || {},
          status:
            d.status === 'running' && (d.updatedAt || d.createdAt) < staleCutoff
              ? 'failed'
              : d.status,
          progress: d.progress || 0,
          resultText: d.status === 'completed' ? d.resultText || '' : undefined,
          error:
            d.status === 'running' && (d.updatedAt || d.createdAt) < staleCutoff
              ? 'Generation timed out. Please retry.'
              : d.error || '',
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
          completedAt: d.completedAt || 0,
        })),
      });
    }

    const mine = loadDevBgJobs()
      .filter((j) => j.userId === uid)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30)
      .map((j) => ({
        ...j,
        status:
          j.status === 'running' && (j.updatedAt || j.createdAt) < staleCutoff
            ? ('failed' as const)
            : j.status,
        error:
          j.status === 'running' && (j.updatedAt || j.createdAt) < staleCutoff
            ? 'Generation timed out. Please retry.'
            : j.error,
      }));
    return res.json({ jobs: mine });
  } catch {
    return res.status(500).json({ error: 'Could not load background jobs.' });
  }
});

app.delete('/api/jobs/:jobId', authenticateRequest, async (req, res) => {
  try {
    const uid = req.authUser?.uid;
    const jobId = String(req.params.jobId || '').trim();
    if (!uid || !/^job_[a-z]+_\d+_[a-f0-9]{8}$/.test(jobId)) {
      return res.status(400).json({ error: 'Invalid job ID.' });
    }
    if (mongoose.connection.readyState === 1) {
      await BackgroundJobModel.deleteOne({ jobId, userId: uid });
      return res.json({ ok: true });
    }
    const filtered = loadDevBgJobs().filter((j) => !(j.jobId === jobId && j.userId === uid));
    saveDevBgJobs(filtered);
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Could not delete background job.' });
  }
});

// --- Server Startup with Mandatory Production DB Check & Admin-Only Live Voice Tutor Bridge ---
async function startServer() {
  await initDatabase();

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', async (request, socket, head) => {
    try {
      const parsedUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (parsedUrl.pathname !== '/api/live') {
        return;
      }

      const token = parsedUrl.searchParams.get('token') || '';
      const verified = await verifyFirebaseIdToken(token);
      // Costly Endpoint #3: Live Voice Tutor WebSocket — STRICTLY ADMIN-ONLY
      if (!verified.isAdmin) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request, verified, parsedUrl);
      });
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
    }
  });

  wss.on('connection', async (ws: WebSocket, _req: http.IncomingMessage, _user: VerifiedAuthUser, parsedUrl: URL) => {
    const lang = parsedUrl.searchParams.get('lang') === 'hi' ? 'Hindi' : 'English';
    const rawVoice = parsedUrl.searchParams.get('voice') || 'Zephyr';
    const voiceName = VALID_VOICES.has(rawVoice) ? rawVoice : 'Zephyr';

    let liveSession: any = null;
    try {
      const ai = getServerAI();
      liveSession = await ai.live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          systemInstruction: `You are EduSphere AI, an encouraging, concise live academic voice tutor. Speak clearly in ${lang} and guide the student step-by-step.`,
        },
        callbacks: {
          onopen: () => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ready' }));
            }
          },
          onmessage: (msg: any) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            if (msg.serverContent?.interrupted) {
              ws.send(JSON.stringify({ type: 'interrupted' }));
              return;
            }
            const parts = msg.serverContent?.modelTurn?.parts || [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                ws.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
              }
            }
          },
          onerror: (err: any) => {
            console.error('[LiveTutor WS] Upstream error:', err?.message || err);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', message: 'Voice session error.' }));
            }
          },
          onclose: () => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.close(1000, 'Upstream session closed');
            }
          },
        },
      });
    } catch (err: any) {
      console.error('[LiveTutor WS] Connect failed:', err?.message || err);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message: 'Unable to connect to live voice tutor.' }));
        ws.close(1011, 'Live connect failed');
      }
      return;
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'audio' && typeof msg.data === 'string' && liveSession) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        }
      } catch {
        // Ignore malformed frames
      }
    });

    ws.on('close', () => {
      try {
        liveSession?.close?.();
      } catch {
        // Ignore close errors
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    // Express 5-safe SPA catch-all (avoids path-to-regexp '*' PathError)
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        return next();
      }
      return res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[EduSphere Server] Running on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('[EduSphere Server] Fatal startup error:', err);
  process.exit(1);
});
