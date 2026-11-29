import React, { useEffect, useState, useMemo } from 'react';
import {
  Users,
  Search,
  Filter,
  Download,
  Plus,
  RefreshCw,
  Award,
  Flame,
  Clock,
  BookOpen,
  ArrowUpDown,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  X,
  Sparkles,
  Zap,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  UserCheck,
  Lock,
  Layers,
  Mail,
  CreditCard,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { User } from '../types';
import { authFetch } from '../services/authService';
import { ADMIN_LAB_FEATURES, AdminCategory } from '../config/featureBuckets';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [adminTab, setAdminTab] = useState<'roster' | 'subscriptions' | 'labs'>('roster');
  const [labFilter, setLabFilter] = useState<'all' | AdminCategory>('all');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'points' | 'streak' | 'studyTime' | 'joined'>('points');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  
  // Selected user for detailed inspection modal
  const [inspectingUser, setInspectingUser] = useState<User | null>(null);
  
  // Modal for registering a new student
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newStudentForm, setNewStudentForm] = useState({
    name: '',
    email: '',
    educationLevel: 'Class 10',
    points: 100
  });
  const [subscriptionGrant, setSubscriptionGrant] = useState({
    email: '',
    planId: 'plus' as 'plus' | 'pro',
    durationDays: 30,
  });
  const [isGrantingSubscription, setIsGrantingSubscription] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [accessDenied, setAccessDenied] = useState(false);

  const fetchUsers = async () => {
    setRefreshing(true);
    setAccessDenied(false);
    try {
      const res = await authFetch('/api/admin/users');
      if (res.status === 401 || res.status === 403) {
        setAccessDenied(true);
        setUsers([]);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setUsers(data);
      }
    } catch (err) {
      console.error('Failed to fetch users', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Quick Notification Toast Timer
  useEffect(() => {
    if (actionNotice) {
      const timer = setTimeout(() => setActionNotice(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [actionNotice]);

  // Handle Quick Merit XP Bonus
  const handleAwardXP = async (userId: string, bonusAmount = 100) => {
    try {
      const res = await authFetch(`/api/admin/users/${userId}/xp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: bonusAmount })
      });
      if (res.ok) {
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, points: (u.points || 0) + bonusAmount } : u));
        if (inspectingUser && inspectingUser.id === userId) {
          setInspectingUser(prev => prev ? { ...prev, points: (prev.points || 0) + bonusAmount } : null);
        }
        setActionNotice({ message: `Awarded +${bonusAmount} XP to learner!`, type: 'success' });
      } else {
        const errData = await res.json().catch(() => ({}));
        setActionNotice({ message: errData.error || 'Failed to award bonus XP', type: 'error' });
      }
    } catch {
      setActionNotice({ message: 'Failed to award bonus XP', type: 'error' });
    }
  };

  // Handle New Student Registration
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentForm.name || !newStudentForm.email) return;
    setIsSubmitting(true);
    try {
      const res = await authFetch('/api/admin/users/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newStudentForm)
      });
      const data = await res.json();
      const createdUser = data.user || (data.id ? data : null);
      if (res.ok && createdUser) {
        setUsers(prev => [createdUser, ...prev]);
        setIsCreateModalOpen(false);
        setNewStudentForm({ name: '', email: '', educationLevel: 'Class 10', points: 100 });
        setActionNotice({ message: `Successfully enrolled ${createdUser.name}`, type: 'success' });
      } else {
        setActionNotice({ message: data.error || 'Registration failed', type: 'error' });
      }
    } catch {
      setActionNotice({ message: 'Network error creating student', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGrantSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGrantingSubscription(true);
    try {
      const res = await authFetch('/api/admin/subscriptions/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subscriptionGrant),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionNotice({
          message: data.error || 'Could not grant the subscription.',
          type: 'error',
        });
        return;
      }

      const planName = data.plan === 'pro' ? 'EduSphere Pro' : 'EduSphere Plus';
      setActionNotice({
        message: `${planName} for ${data.durationDays} days will activate automatically for ${data.email} when they sign in.`,
        type: 'success',
      });
      setSubscriptionGrant((prev) => ({ ...prev, email: '' }));
    } catch {
      setActionNotice({ message: 'Network error while granting the subscription.', type: 'error' });
    } finally {
      setIsGrantingSubscription(false);
    }
  };

  // Export CSV Roster
  const handleExportCSV = () => {
    if (!users.length) return;
    const headers = ['ID', 'Name', 'Email', 'Level', 'XP Points', 'Streak Days', 'Study Minutes', 'Badges Count', 'Joined Date'];
    const rows = users.map(u => [
      u.id,
      `"${u.name}"`,
      `"${u.email}"`,
      `"${u.educationLevel || u.level || 'Class 10'}"`,
      u.points || 0,
      u.streak || 0,
      u.progress?.totalStudyMinutes || 0,
      u.badges?.length || 0,
      u.joinedAt ? new Date(u.joinedAt).toLocaleDateString() : 'N/A'
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `edusphere-students-roster-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setActionNotice({ message: 'Exported student roster to CSV', type: 'success' });
  };

  // Filter and Sort Pipeline
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const matchesSearch = 
        user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.id?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const level = user.educationLevel || user.level || 'General';
      const matchesLevel = selectedLevelFilter === 'All' || level.toLowerCase().includes(selectedLevelFilter.toLowerCase());

      return matchesSearch && matchesLevel;
    }).sort((a, b) => {
      let valA = 0;
      let valB = 0;
      if (sortBy === 'points') {
        valA = a.points || 0;
        valB = b.points || 0;
      } else if (sortBy === 'streak') {
        valA = a.streak || 0;
        valB = b.streak || 0;
      } else if (sortBy === 'studyTime') {
        valA = a.progress?.totalStudyMinutes || 0;
        valB = b.progress?.totalStudyMinutes || 0;
      } else if (sortBy === 'joined') {
        valA = new Date(a.joinedAt || 0).getTime();
        valB = new Date(b.joinedAt || 0).getTime();
      }
      return sortDirection === 'desc' ? valB - valA : valA - valB;
    });
  }, [users, searchQuery, selectedLevelFilter, sortBy, sortDirection]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalLearners = users.length;
    const totalMinutes = users.reduce((acc, u) => acc + (u.progress?.totalStudyMinutes || 0), 0);
    const totalXP = users.reduce((acc, u) => acc + (u.points || 0), 0);
    const activeStreaks = users.filter(u => (u.streak || 0) >= 7).length;
    const avgXP = totalLearners > 0 ? Math.round(totalXP / totalLearners) : 0;
    return {
      totalLearners,
      totalHours: Math.round(totalMinutes / 60),
      totalXP,
      activeStreaks,
      avgXP
    };
  }, [users]);

  if (accessDenied) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-950 text-rose-400 flex items-center justify-center border border-rose-800/60">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Administrator Access Required</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            This console is restricted to verified EduSphere administrators. Sign in with an authorized admin account to manage learners.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8">
      {/* Toast Notice */}
      {actionNotice && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl border text-sm font-semibold transition-all ${
            actionNotice.type === 'success'
              ? 'bg-emerald-950 text-emerald-200 border-emerald-700/80 shadow-emerald-950/50'
              : 'bg-rose-950 text-rose-200 border-rose-700/80 shadow-rose-950/50'
          }`}
        >
          {actionNotice.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-400" />
          )}
          <span>{actionNotice.message}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header & Quick Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Academic Operations Console
                </h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Real-time student registry, curriculum engagement analytics, and telemetry
                </p>
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={fetchUsers}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors min-h-[44px]"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-400 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-colors min-h-[44px]"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-xs font-bold text-white shadow-md shadow-indigo-600/30 transition-all min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Enroll Student</span>
            </button>
          </div>
        </div>

        {/* Executive KPI Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Enrolled</span>
              <Users className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{metrics.totalLearners}</div>
            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400" /> Verified Accounts
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Study Logged</span>
              <Clock className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{metrics.totalHours} hrs</div>
            <div className="text-[11px] text-slate-400 mt-1">Across all tracks</div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Points</span>
              <Award className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{metrics.totalXP.toLocaleString()} XP</div>
            <div className="text-[11px] text-slate-400 mt-1">~{metrics.avgXP} XP / student</div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Power Streaks</span>
              <Flame className="w-4 h-4 text-orange-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{metrics.activeStreaks}</div>
            <div className="text-[11px] text-slate-400 mt-1">≥7 consecutive days</div>
          </div>

          <button
            type="button"
            onClick={() => setAdminTab('labs')}
            className="text-left p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/60 transition-colors col-span-2 lg:col-span-1"
          >
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Feature Buckets</span>
              <Lock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {ADMIN_LAB_FEATURES.length} Gated
            </div>
            <div className="text-[11px] text-slate-400 mt-1">3 Hero · 6 Support live for students</div>
          </button>
        </div>

        {/* Primary View Switcher: Student Roster vs Admin-Only & Roadmap Labs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => setAdminTab('roster')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                adminTab === 'roster'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Student Roster &amp; Analytics</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('labs')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                adminTab === 'labs'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Admin-Only &amp; Roadmap Labs ({ADMIN_LAB_FEATURES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('subscriptions')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                adminTab === 'subscriptions'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Subscription Access</span>
            </button>
          </div>

          {adminTab === 'labs' && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All Gated' },
                  { id: 'costly', label: 'Costly Studios (Veo / Audio)' },
                  { id: 'coming_soon', label: 'Coming Soon Roadmap' },
                  { id: 'off_focus', label: 'Off-Focus / Internal' }
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setLabFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    labFilter === cat.id
                      ? 'bg-white text-slate-950'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {adminTab === 'subscriptions' && (
          <section className="max-w-3xl rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-7 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-950 text-indigo-300 border border-indigo-800/60 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">Grant a subscription by email</h2>
                <p className="text-sm text-slate-400 mt-1">
                  The selected plan activates automatically when the matching verified email signs in.
                  If they are already signed in, it applies on their next app request.
                </p>
              </div>
            </div>

            <form onSubmit={handleGrantSubscription} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="subscription-grant-email"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Student email
                </label>
                <input
                  id="subscription-grant-email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  placeholder="student@gmail.com"
                  value={subscriptionGrant.email}
                  onChange={(e) =>
                    setSubscriptionGrant((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="subscription-grant-plan"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Plan
                </label>
                <select
                  id="subscription-grant-plan"
                  value={subscriptionGrant.planId}
                  onChange={(e) =>
                    setSubscriptionGrant((prev) => ({
                      ...prev,
                      planId: e.target.value as 'plus' | 'pro',
                    }))
                  }
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="plus">EduSphere Plus</option>
                  <option value="pro">EduSphere Pro</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="subscription-grant-duration"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Duration
                </label>
                <select
                  id="subscription-grant-duration"
                  value={subscriptionGrant.durationDays}
                  onChange={(e) =>
                    setSubscriptionGrant((prev) => ({
                      ...prev,
                      durationDays: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3.5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value={30}>30 days</option>
                  <option value={90}>90 days</option>
                  <option value={365}>365 days</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={isGrantingSubscription}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-bold text-white transition-colors"
              >
                <CreditCard className="w-4 h-4" />
                {isGrantingSubscription ? 'Saving grant...' : 'Grant subscription'}
              </button>
            </form>
          </section>
        )}

        {/* Admin-Only & Coming Soon Internal Labs Launcher */}
        {adminTab === 'labs' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-300">
              <span>
                These modules are hidden from the student interface to control API cost and keep Class 9–12 focus sharp. Verified admins can launch and test any module directly below.
              </span>
              <span className="text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                Showing {ADMIN_LAB_FEATURES.filter((f) => labFilter === 'all' || f.adminCategory === labFilter).length} modules
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ADMIN_LAB_FEATURES.filter(
                (f) => labFilter === 'all' || f.adminCategory === labFilter
              ).map((item) => (
                <div
                  key={item.key}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-400">
                      <span>{item.tierLabelEn}</span>
                      <span className="font-mono text-slate-500">{item.route.replace('/dashboard/', '/')}</span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-white tracking-tight">
                      {item.titleEn}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      {item.descEn}
                    </p>
                    <p className="mt-2.5 text-[11px] text-amber-300/90 leading-snug">
                      Note: {item.adminNote}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(item.route)}
                    className="w-full inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-indigo-600 text-xs font-semibold text-white transition-colors"
                  >
                    <span>Launch in Admin Preview</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter & Search Toolbar (Student Roster View) */}
        {adminTab === 'roster' && (
        <>
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by student name, email, or user ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 min-h-[44px]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                aria-label="Clear search query"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Track Filter */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <Filter className="w-4 h-4 text-slate-500 shrink-0" />
            {['All', 'Class 10', 'Class 12', 'JEE', 'NEET', 'UPSC'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setSelectedLevelFilter(lvl)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors min-h-[38px] ${
                  selectedLevelFilter === lvl
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          {/* Sort Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-slate-400 font-semibold hidden sm:inline">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 focus:outline-none focus:border-indigo-500 min-h-[44px]"
            >
              <option value="points">XP Points</option>
              <option value="streak">Streak Days</option>
              <option value="studyTime">Study Minutes</option>
              <option value="joined">Date Joined</option>
            </select>
            <button
              onClick={() => setSortDirection(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Toggle sort direction"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dense Academic Roster Table */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
          {loading ? (
            <div className="p-16 text-center text-slate-400 text-sm">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-400 mb-3" />
              Loading student directory...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-16 text-center text-slate-400">
              <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <div className="text-base font-bold text-white mb-1">No Students Found</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No enrolled students matched your search "{searchQuery}" or selected track filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950/80 border-b border-slate-800">
                    <th scope="col" className="p-4 sm:p-5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Learner Profile
                    </th>
                    <th scope="col" className="p-4 sm:p-5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Curriculum Track
                    </th>
                    <th scope="col" className="p-4 sm:p-5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                      XP / Streak
                    </th>
                    <th scope="col" className="p-4 sm:p-5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Study Time
                    </th>
                    <th scope="col" className="p-4 sm:p-5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Mastered Badges
                    </th>
                    <th scope="col" className="p-4 sm:p-5 text-xs font-bold text-slate-400 uppercase tracking-wider text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredUsers.map((user) => {
                    const level = user.educationLevel || user.level || 'Class 10';
                    const studyMins = user.progress?.totalStudyMinutes || 0;
                    const studyHours = (studyMins / 60).toFixed(1);

                    return (
                      <tr
                        key={user.id}
                        className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                        onClick={() => setInspectingUser(user)}
                      >
                        {/* Student Name & Email */}
                        <td className="p-4 sm:p-5">
                          <div className="flex items-center gap-3">
                            {user.picture ? (
                              <img
                                src={user.picture}
                                alt=""
                                className="w-10 h-10 rounded-full border border-slate-700 object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-indigo-900/60 border border-indigo-700/60 text-indigo-300 font-bold text-sm flex items-center justify-center">
                                {user.name.charAt(0)}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-sm text-white group-hover:text-indigo-300 transition-colors flex items-center gap-2">
                                <span>{user.name}</span>
                                {user.streak >= 14 && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-orange-950 text-orange-400 border border-orange-800/60 font-semibold">
                                    Power
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400">{user.email}</div>
                            </div>
                          </div>
                        </td>

                        {/* Curriculum Track */}
                        <td className="p-4 sm:p-5">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                            {level}
                          </span>
                        </td>

                        {/* Points & Streak */}
                        <td className="p-4 sm:p-5">
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-sm text-indigo-400">
                              {user.points?.toLocaleString() || 0} XP
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-400 bg-orange-950/40 px-2 py-0.5 rounded-full border border-orange-900/50">
                              <Flame className="w-3 h-3" /> {user.streak || 0}d
                            </span>
                          </div>
                        </td>

                        {/* Study Minutes / Hours */}
                        <td className="p-4 sm:p-5 text-sm text-slate-300 font-medium">
                          {studyHours} hrs <span className="text-xs text-slate-500">({studyMins}m)</span>
                        </td>

                        {/* Badges */}
                        <td className="p-4 sm:p-5">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2.5 py-0.5 rounded-full bg-purple-950/60 text-purple-300 border border-purple-800/60 text-xs font-bold">
                              {user.badges?.length || 0} Badges
                            </span>
                          </div>
                        </td>

                        {/* Action Buttons */}
                        <td className="p-4 sm:p-5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleAwardXP(user.id, 100)}
                              title="Award +100 XP Merit"
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-950/70 hover:bg-indigo-900 text-indigo-300 border border-indigo-800/60 text-xs font-bold transition-colors inline-flex items-center gap-1"
                            >
                              <Zap className="w-3 h-3 text-amber-400" />
                              <span>+100 XP</span>
                            </button>
                            <button
                              onClick={() => setInspectingUser(user)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                              title="Inspect student analytics"
                              aria-label={`Inspect ${user.name}`}
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Table Footer Summary */}
          <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Showing {filteredUsers.length} of {users.length} enrolled students</span>
            <span>Verified Admin Operations</span>
          </div>
        </div>
        </>
        )}
      </div>

      {/* STUDENT DETAILS INSPECTION MODAL */}
      {inspectingUser && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 relative">
            <button
              onClick={() => setInspectingUser(null)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-4 pb-6 border-b border-slate-800">
              {inspectingUser.picture ? (
                <img
                  src={inspectingUser.picture}
                  alt=""
                  className="w-14 h-14 rounded-full border-2 border-indigo-500 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-indigo-600 text-white font-bold text-xl flex items-center justify-center">
                  {inspectingUser.name.charAt(0)}
                </div>
              )}
              <div>
                <h3 className="text-xl font-bold text-white">{inspectingUser.name}</h3>
                <div className="text-xs text-slate-400">{inspectingUser.email}</div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-800 text-[11px] font-semibold">
                    {inspectingUser.educationLevel || inspectingUser.level || 'Class 10'}
                  </span>
                  <span className="text-xs text-slate-400">
                    Enrolled: {inspectingUser.joinedAt ? new Date(inspectingUser.joinedAt).toLocaleDateString() : 'Active'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-3 gap-3 my-6">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="text-xs text-slate-400">Total Points</div>
                <div className="text-lg font-bold text-indigo-400">{inspectingUser.points} XP</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="text-xs text-slate-400">Study Streak</div>
                <div className="text-lg font-bold text-orange-400">🔥 {inspectingUser.streak || 0} Days</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="text-xs text-slate-400">Study Minutes</div>
                <div className="text-lg font-bold text-emerald-400">
                  {inspectingUser.progress?.totalStudyMinutes || 0} min
                </div>
              </div>
            </div>

            {/* Mastered Topics */}
            <div className="mb-6">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-400" /> Mastered Concepts & Topics
              </h4>
              {inspectingUser.progress?.masteredTopics && inspectingUser.progress.masteredTopics.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {inspectingUser.progress.masteredTopics.map((top, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium"
                    >
                      ✓ {top}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">No topics marked as mastered yet.</div>
              )}
            </div>

            {/* Badges Collection */}
            <div className="mb-6">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" /> Earned Badges ({inspectingUser.badges?.length || 0})
              </h4>
              <div className="flex flex-wrap gap-2">
                {inspectingUser.badges && inspectingUser.badges.length > 0 ? (
                  inspectingUser.badges.map((b: any, idx: number) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-amber-950/60 text-amber-300 border border-amber-800/60 text-xs font-semibold"
                    >
                      🏅 {typeof b === 'string' ? b : b.name}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500 italic">No badges earned yet.</span>
                )}
              </div>
            </div>

            {/* Award XP Directly */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">Award academic merit directly:</span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleAwardXP(inspectingUser.id, 50)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-900/60 hover:bg-indigo-900 text-indigo-200 text-xs font-bold"
                >
                  +50 XP
                </button>
                <button
                  onClick={() => handleAwardXP(inspectingUser.id, 100)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                >
                  +100 XP
                </button>
                <button
                  onClick={() => handleAwardXP(inspectingUser.id, 250)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
                >
                  +250 XP
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / ENROLL STUDENT MODAL */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <Plus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Enroll New Student</h3>
                <p className="text-xs text-slate-400">Provision an educational profile manually</p>
              </div>
            </div>

            <form onSubmit={handleCreateStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maya Sundaram"
                  value={newStudentForm.name}
                  onChange={(e) => setNewStudentForm(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Student Email
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. maya@example.edu"
                  value={newStudentForm.email}
                  onChange={(e) => setNewStudentForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Curriculum Track
                </label>
                <select
                  value={newStudentForm.educationLevel}
                  onChange={(e) => setNewStudentForm(prev => ({ ...prev, educationLevel: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Class 8">Class 8</option>
                  <option value="Class 9">Class 9</option>
                  <option value="Class 10">Class 10 (CBSE/State)</option>
                  <option value="Class 11">Class 11</option>
                  <option value="Class 12">Class 12</option>
                  <option value="JEE Aspirant">JEE Main & Advanced</option>
                  <option value="NEET Aspirant">NEET Medical</option>
                  <option value="UPSC Aspirant">UPSC Civil Services</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Initial XP Bonus
                </label>
                <input
                  type="number"
                  min="0"
                  max="10000"
                  value={newStudentForm.points}
                  onChange={(e) => setNewStudentForm(prev => ({ ...prev, points: parseInt(e.target.value) || 0 }))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/30"
                >
                  {isSubmitting ? 'Enrolling...' : 'Confirm Enrollment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
