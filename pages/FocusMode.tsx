import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Coffee,
  Timer,
} from 'lucide-react';
import { useAppContext } from '../App';

interface Task {
  id: string;
  text: string;
  completed: boolean;
}

export const FocusMode: React.FC = () => {
  const { addXP, language, t } = useAppContext();
  const isHindi = language === 'hi';

  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'focus' | 'shortBreak' | 'longBreak'>('focus');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState('');
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const MODES = {
    focus: {
      time: 25 * 60,
      label: isHindi ? 'फोकस (25 मि)' : 'Focus (25m)',
      icon: Timer,
    },
    shortBreak: {
      time: 5 * 60,
      label: isHindi ? 'छोटा ब्रेक (5 मि)' : 'Short Break',
      icon: Coffee,
    },
    longBreak: {
      time: 15 * 60,
      label: isHindi ? 'लंबा ब्रेक (15 मि)' : 'Long Break',
      icon: Coffee,
    },
  };

  useEffect(() => {
    if (!isActive) return;
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive]);

  useEffect(() => {
    if (timeLeft === 0 && isActive) {
      handleTimerComplete();
    }
  }, [timeLeft, isActive]);

  const handleTimerComplete = () => {
    setIsActive(false);
    if (timerRef.current) clearInterval(timerRef.current);

    if (mode === 'focus') {
      const nextCount = sessionsCompleted + 1;
      setSessionsCompleted(nextCount);
      addXP(50);
      switchMode(nextCount % 4 === 0 ? 'longBreak' : 'shortBreak');
    } else {
      switchMode('focus');
    }
  };

  const toggleTimer = () => setIsActive((prev) => !prev);

  const resetTimer = () => {
    setIsActive(false);
    setTimeLeft(MODES[mode].time);
  };

  const switchMode = (newMode: 'focus' | 'shortBreak' | 'longBreak') => {
    setIsActive(false);
    setMode(newMode);
    setTimeLeft(MODES[newMode].time);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    setTasks((prev) => [...prev, { id: Date.now().toString(), text: newTask.trim(), completed: false }]);
    setNewTask('');
  };

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          if (!item.completed) addXP(10);
          return { ...item, completed: !item.completed };
        }
        return item;
      })
    );
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((item) => item.id !== id));
  };

  const progress = ((MODES[mode].time - timeLeft) / MODES[mode].time) * 100;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Unified Header */}
      <div className="bg-white p-6 sm:p-7 rounded-2xl border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-start gap-4">
        <div
          className="w-11 h-11 rounded-xl bg-ink text-white flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <Timer className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-[-0.025em]">
            {t.navFocusTimer}
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 mt-1">
            {isHindi
              ? 'पोमोडोरो तकनीक के साथ बिना भटकाव एकाग्र होकर पढ़ाई करें।'
              : 'Distraction-free Pomodoro sessions with your study checklist.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Timer Card */}
        <div className="lg:col-span-7">
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col items-center justify-between gap-8">
            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label={isHindi ? 'टाइमर मोड' : 'Timer mode'}
              className="grid grid-cols-3 gap-1.5 bg-paper p-1.5 rounded-xl border border-black/[0.06] w-full max-w-md"
            >
              {(Object.keys(MODES) as Array<keyof typeof MODES>).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => switchMode(m)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                    mode === m ? 'bg-ink text-white' : 'text-slate-700 hover:text-ink'
                  }`}
                >
                  {MODES[m].label}
                </button>
              ))}
            </div>

            {/* Responsive Timer Display — never overflows 360px */}
            <div className="text-center w-full space-y-4">
              <div
                aria-live="polite"
                className="text-6xl sm:text-8xl font-semibold tracking-tight text-ink tabular-nums font-mono leading-none"
              >
                {formatTime(timeLeft)}
              </div>
              <div className="w-full max-w-sm mx-auto h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-ink transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleTimer}
                aria-label={
                  isActive
                    ? isHindi
                      ? 'टाइमर रोकें'
                      : 'Pause timer'
                    : isHindi
                    ? 'टाइमर शुरू करें'
                    : 'Start timer'
                }
                className="inline-flex items-center justify-center gap-2 px-8 h-12 rounded-xl bg-ink text-white font-semibold text-sm hover:bg-black transition-colors"
              >
                {isActive ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>{isHindi ? 'रोकें' : 'Pause'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>{isHindi ? 'शुरू करें' : 'Start'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetTimer}
                aria-label={t.reset}
                className="h-12 w-12 rounded-xl bg-paper border border-black/12 flex items-center justify-center text-ink hover:bg-black/[0.05] transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs font-medium text-slate-600">
              {isHindi ? 'पूरे किए गए सेशन:' : 'Sessions completed:'}{' '}
              <span className="font-semibold text-ink tabular-nums">{sessionsCompleted}</span>
            </p>
          </div>
        </div>

        {/* Study Checklist */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl p-6 border border-black/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] h-full flex flex-col">
            <h2 className="text-base font-semibold text-ink mb-4">
              {isHindi ? 'इस सेशन के लक्ष्य' : 'Session Study Tasks'}
            </h2>

            <form onSubmit={addTask} className="flex gap-2 mb-5">
              <label htmlFor="focus-task-input" className="sr-only">
                {isHindi ? 'नया अध्ययन लक्ष्य लिखें' : 'Add a study task'}
              </label>
              <input
                id="focus-task-input"
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder={
                  isHindi ? 'जैसे: अध्याय 4 के 10 प्रश्न हल करें...' : 'e.g., Solve 10 NCERT numericals...'
                }
                className="flex-1 bg-paper border border-black/12 rounded-xl px-3.5 py-2.5 min-h-[44px] text-sm text-ink placeholder:text-slate-500 focus:bg-white focus:ring-2 focus:ring-ink outline-none"
              />
              <button
                type="submit"
                disabled={!newTask.trim()}
                aria-label={isHindi ? 'लक्ष्य जोड़ें' : 'Add task'}
                className="bg-ink text-white w-11 h-11 rounded-xl hover:bg-black disabled:opacity-40 inline-flex items-center justify-center transition-colors shrink-0"
              >
                <Plus className="w-5 h-5" aria-hidden="true" />
              </button>
            </form>

            <div className="space-y-2.5 flex-1">
              {tasks.length === 0 ? (
                <div className="text-center py-10 px-4 rounded-xl bg-paper border border-black/[0.06]">
                  <p className="text-sm font-medium text-slate-700">
                    {isHindi ? 'अभी कोई लक्ष्य नहीं जोड़ा गया है।' : 'No study tasks added yet.'}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    {isHindi
                      ? 'ऊपर अपना पहला अध्याय या अभ्यास लक्ष्य लिखें।'
                      : 'Add one chapter goal above to stay focused.'}
                  </p>
                </div>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className={`flex items-center justify-between p-3.5 rounded-xl border transition-colors ${
                      task.completed
                        ? 'bg-paper border-black/[0.06]'
                        : 'bg-white border-black/[0.08]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="text-emerald-700 w-5 h-5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle className="text-slate-500 w-5 h-5 shrink-0" aria-hidden="true" />
                      )}
                      <span
                        className={`text-sm font-medium truncate ${
                          task.completed ? 'text-slate-500 line-through' : 'text-ink'
                        }`}
                      >
                        {task.text}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label={`${t.delete} ${task.text}`}
                      className="p-2 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors ml-2 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
