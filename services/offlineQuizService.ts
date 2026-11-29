import { EducationLevel, Question, Subject } from '../types';
import { OFFLINE_QUESTION_BANK } from '../data/offlineQuestionBank';
import { GENERATED_OFFLINE_QUESTIONS } from '../data/generatedOfflineQuestionBank';

const shuffle = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const getOfflineQuizQuestions = (
  subject: Subject,
  level: EducationLevel,
  count = 10,
): Question[] => {
  const bank = [...(OFFLINE_QUESTION_BANK[subject] || []), ...(GENERATED_OFFLINE_QUESTIONS[subject] || [])];
  const matching = bank.filter((q) => q.level === level || level === 'General Learner');
  const source = matching.length > 0 ? matching : bank;
  return shuffle(source).slice(0, count);
};

export const hasOfflineQuiz = (subject: Subject): boolean =>
  ((OFFLINE_QUESTION_BANK[subject] || []).length + (GENERATED_OFFLINE_QUESTIONS[subject] || []).length) > 0;

export const getOfflineQuizCount = (): number =>
  Object.values(OFFLINE_QUESTION_BANK).reduce((total, questions) => total + (questions?.length || 0), 0) +
  Object.values(GENERATED_OFFLINE_QUESTIONS).reduce((total, questions) => total + (questions?.length || 0), 0);