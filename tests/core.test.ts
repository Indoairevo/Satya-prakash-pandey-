import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  scopedStorageKey,
  canonicalChatSessionId,
  safeJsonParse,
} from '../utils/safeStorage';
import {
  canClaimOrderForFulfillment,
  computeNextSubscriptionExpiry,
  normalizeAdminSubscriptionGrant,
  atomicConsumeInMemoryQuota,
  computeBoundedXpAward,
  buildVisualStudyCardSvg,
  FULFILLMENT_LOCK_TTL_MS,
} from '../server/core/stateGuards';
import { dbService } from '../services/dbService';
import { ModelPaper } from '../types';

test('safeStorage: scopes storage keys per UID and sanitizes unsafe characters', () => {
  const keyA = scopedStorageKey('edusphere_doubt_history', 'user-123');
  const keyB = scopedStorageKey('edusphere_doubt_history', 'user-456');
  assert.notEqual(keyA, keyB);
  assert.equal(keyA, 'edusphere_doubt_history__user-123');
  assert.equal(scopedStorageKey('chat', null), 'chat__anon');
});

test('safeStorage: canonicalChatSessionId never double-prefixes existing UID prefix', () => {
  const uid = 'uidAlphaBeta123456';
  const first = canonicalChatSessionId(uid, 'session_1700000000');
  const second = canonicalChatSessionId(uid, first);
  assert.equal(first, 'uidAlphaBeta_session_1700000000');
  assert.equal(second, first);
});

test('safeStorage: safeJsonParse returns fallback on malformed JSON or failed validator', () => {
  assert.deepEqual(safeJsonParse('{corrupted', []), []);
  assert.deepEqual(
    safeJsonParse('{"not":"array"}', [], (v): v is string[] => Array.isArray(v)),
    []
  );
  assert.deepEqual(
    safeJsonParse('["a","b"]', [], (v): v is string[] => Array.isArray(v)),
    ['a', 'b']
  );
});

test('offline model papers and answer drafts persist per user', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    },
  });

  const paper: ModelPaper = {
    id: 'offline-paper-1',
    subject: 'Mathematics',
    level: 'Class 10',
    board: 'CBSE',
    totalMarks: 1,
    sections: [],
    createdAt: 1,
  };

  try {
    dbService.setActiveUser('offline-student');
    dbService.saveModelPaper(paper);
    dbService.savePaperAnswers(paper.id, { q1: 'answer' });
    assert.deepEqual(dbService.getSavedModelPapers(), [paper]);
    assert.deepEqual(dbService.getPaperAnswers(paper.id), { q1: 'answer' });

    dbService.setActiveUser('another-student');
    assert.deepEqual(dbService.getSavedModelPapers(), []);
    assert.deepEqual(dbService.getPaperAnswers(paper.id), {});
  } finally {
    dbService.setActiveUser(null);
    if (previousWindow) {
      Object.defineProperty(globalThis, 'window', previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  }
});

test('payment state machine: completed orders are skipped, active locks hold, stale crashed locks recover', () => {
  const now = 1_700_000_000_000;
  assert.equal(
    canClaimOrderForFulfillment({ fulfillmentStatus: 'completed', fulfilled: true }, now),
    'completed'
  );
  assert.equal(
    canClaimOrderForFulfillment(
      { fulfillmentStatus: 'activating', fulfillmentClaimedAt: now - 5_000 },
      now
    ),
    'in_flight'
  );
  assert.equal(
    canClaimOrderForFulfillment(
      {
        fulfillmentStatus: 'activating',
        fulfillmentClaimedAt: now - FULFILLMENT_LOCK_TTL_MS - 1_000,
      },
      now
    ),
    'claimable'
  );
  assert.equal(canClaimOrderForFulfillment({ fulfillmentStatus: 'pending' }, now), 'claimable');
});

test('payment expiry: stacks legitimate renewals on active same-tier plan and starts fresh on tier change', () => {
  const now = 1_700_000_000_000;
  const dayMs = 24 * 60 * 60 * 1000;
  const activeExpiry = now + 10 * dayMs;

  const renewed = computeNextSubscriptionExpiry('plus', activeExpiry, 'plus', 30, now);
  assert.equal(renewed, activeExpiry + 30 * dayMs);

  const upgraded = computeNextSubscriptionExpiry('plus', activeExpiry, 'pro', 30, now);
  assert.equal(upgraded, now + 30 * dayMs);
});

test('admin subscription grants normalize email and reject invalid plan or duration', () => {
  assert.deepEqual(normalizeAdminSubscriptionGrant(' Student@Gmail.com ', 'PRO', 90), {
    email: 'student@gmail.com',
    plan: 'pro',
    durationDays: 90,
  });
  assert.equal(normalizeAdminSubscriptionGrant('not-an-email', 'plus', 30), null);
  assert.equal(normalizeAdminSubscriptionGrant('student@example.com', 'free', 30), null);
  assert.equal(normalizeAdminSubscriptionGrant('student@example.com', 'plus', 31), null);
});

test('quota guard: strictly enforces daily limit without over-allocation', () => {
  const store: Record<string, number> = {};
  const results = Array.from({ length: 10 }, () => atomicConsumeInMemoryQuota(store, 'u1:2026-11-29', 5));
  const allowedCount = results.filter((r) => r.allowed).length;
  assert.equal(allowedCount, 5);
  assert.equal(store['u1:2026-11-29'], 5);
});

test('server XP bounds: clamps per-event and daily totals and rejects invalid amounts', () => {
  assert.deepEqual(computeBoundedXpAward(-50, 0), {
    awarded: 0,
    nextDailyEarned: 0,
    capped: false,
  });
  const huge = computeBoundedXpAward(999999, 0);
  assert.equal(huge.awarded, 250);
  assert.equal(huge.capped, true);

  const nearCap = computeBoundedXpAward(200, 1450);
  assert.equal(nearCap.awarded, 50);
  assert.equal(nearCap.nextDailyEarned, 1500);
  assert.equal(nearCap.capped, true);
});

test('visual study card generator: honors style, aspect ratio, and XML-escapes prompt', () => {
  const card = buildVisualStudyCardSvg('DNA <Helix> & "Bonds"', '3d-render', '1:1');
  assert.equal(card.width, 720);
  assert.equal(card.height, 720);
  assert.equal(card.style, '3d-render');
  assert.equal(card.aspectRatio, '1:1');
  assert.match(card.svg, /&lt;Helix&gt;/);
  assert.match(card.svg, /&amp;/);
  assert.match(card.svg, /3D CONCEPT STUDY CARD/);
});

test('firestore.rules static security invariants', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // Must block owner client updates to points/streak/badges/progress
  assert.match(rules, /request\.resource\.data\.points == resource\.data\.points/);
  assert.match(rules, /request\.resource\.data\.streak == resource\.data\.streak/);
  assert.match(rules, /'name', 'phone', 'picture', 'educationLevel', 'level', 'updatedAt'/);
  assert.doesNotMatch(rules, /affectedKeys\(\)\.hasOnly\(\[\s*'name'[^\]]*'points'/);

  // Must lock initial XP/streak on profile creation
  assert.match(rules, /request\.resource\.data\.points == 100/);
  assert.match(rules, /request\.resource\.data\.streak == 1/);

  // Must keep default deny catch-all and zero hardcoded personal Gmail addresses
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.doesNotMatch(rules, /@gmail\.com/i);
});
