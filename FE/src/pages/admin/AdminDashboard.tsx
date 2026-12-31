import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { adminApi, AdminManagedUser, AdminStats } from '@/lib/api';
import { Users, FileText, CheckCircle, Target, Loader2, DollarSign, TrendingUp } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatScore } from '@/lib/score';

export function AdminDashboard() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [loading, setLoading] = useState(true);

  const copy = {
    loadErrorTitle: language === 'vi' ? 'Lỗi tải dữ liệu' : 'Unable to load admin data',
    loadErrorDescription: language === 'vi' ? 'Hãy chắc chắn bạn có quyền admin.' : 'Make sure your account still has admin access.',
    totalUsers: language === 'vi' ? 'Total users' : 'Total users',
    questionsAvailable: language === 'vi' ? 'Có sẵn trên hệ thống' : 'Available in the system',
    answers: language === 'vi' ? 'Answers' : 'Answers',
    admins: language === 'vi' ? 'admins' : 'admins',
    completed: language === 'vi' ? 'completed' : 'completed',
    avgScore: language === 'vi' ? 'Average score' : 'Average score',
    subtitle: language === 'vi' ? 'Tổng quan hoạt động hệ thống Invera AI.' : 'Overview of current activity across the Invera system.',
    recentGrowth: language === 'vi' ? 'Đà tăng user gần đây' : 'Recent user growth',
    recentGrowthDescription: language === 'vi' ? 'Số tài khoản mới trong nhóm người dùng vừa đăng ký gần nhất.' : 'New accounts in the most recent group of registered users.',
    adminBadge: language === 'vi' ? 'Admin' : 'Admin',
    sessionStatus: language === 'vi' ? 'Trạng thái session' : 'Session status',
    sessionStatusDescription: language === 'vi' ? 'Tỷ lệ session đã hoàn thành so với session đang mở.' : 'Share of completed sessions compared with open sessions.',
    questionsDistribution: language === 'vi' ? 'Questions distribution' : 'Questions distribution',
    questionsDistributionDescription: language === 'vi' ? 'Phân bổ câu hỏi theo role và level để nhìn nhanh độ phủ hệ thống.' : 'Question coverage by role and level at a glance.',
    locale: language === 'vi' ? 'vi-VN' : 'en-US',
    totalRevenue: language === 'vi' ? 'Tổng doanh thu' : 'Total Revenue',
    activeUsers: language === 'vi' ? 'User hoạt động' : 'Active users',
    activeUsersDesc: language === 'vi' ? 'Online' : 'Online',
    revenueDesc: language === 'vi' ? 'Doanh thu cổng thanh toán' : 'Real-world gateway revenue',
  };

  const formatRevenue = (value: number) => {
    return new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatShortRevenue = (val: number) => {
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')}M`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(0)}k`;
    return val.toString();
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [statsData, usersData] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers({ limit: 100, offset: 0 }),
      ]);
      setStats(statsData);
      setUsers(usersData || []);
    } catch (err) {
      toast({
        title: copy.loadErrorTitle,
        description: err instanceof Error ? err.message : copy.loadErrorDescription,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const safeStats: AdminStats = stats ?? {
    total_users: 0,
    total_admins: 0,
    total_sessions: 0,
    completed_sessions: 0,
    total_answers: 0,
    avg_score: 0,
    total_questions: 0,
    active_users: 0,
    total_revenue: 0,
    role_distribution: {},
    level_distribution: {},
  };

  const statCards = [
    {
      title: copy.totalUsers,
      value: safeStats.total_users,
      icon: Users,
      desc: `${safeStats.total_admins} ${copy.admins}`,
      path: '/admin/users'
    },
    {
      title: copy.activeUsers,
      value: safeStats.active_users ?? 0,
      icon: Users,
      desc: copy.activeUsersDesc,
      path: '/admin/users'
    },
    {
      title: 'Sessions',
      value: safeStats.total_sessions,
      icon: FileText,
      desc: `${safeStats.completed_sessions} ${copy.completed}`,
      path: '/admin/sessions'
    },
    {
      title: copy.totalRevenue,
      value: formatRevenue(safeStats.total_revenue ?? 0),
      icon: DollarSign,
      desc: copy.revenueDesc,
      path: '/admin/revenue'
    },
    {
      title: 'Questions',
      value: safeStats.total_questions,
      icon: Target,
      desc: copy.questionsAvailable,
      path: null
    },
    {
      title: copy.answers,
      value: safeStats.total_answers,
      icon: CheckCircle,
      desc: `${copy.avgScore}: ${formatScore(safeStats.avg_score ?? 0)}`,
      path: null
    },
  ];

  const questionRoleData = useMemo(
    () =>
      Object.entries(safeStats.role_distribution ?? {})
        .map(([role, count]) => ({
          role: role.replaceAll('_', ' '),
          count,
        }))
        .filter((item) => item.count > 0),
    [safeStats.role_distribution],
  );

  const questionLevelData = useMemo(
    () =>
      ['intern', 'junior', 'mid', 'senior'].map((level) => ({
        level,
        count: safeStats.level_distribution?.[level] ?? 0,
      })),
    [safeStats.level_distribution],
  );

  const recentUsersChart = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    
    const monday = new Date(now);
    monday.setDate(now.getDate() - daysToMonday);
    monday.setHours(0, 0, 0, 0);

    const weekDays: { label: string; signups: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const label = d.toLocaleDateString(copy.locale, { day: '2-digit', month: '2-digit' });
      weekDays.push({ label, signups: 0 });
    }

    users.forEach((entry) => {
      const entryDate = new Date(entry.created_at);
      if (entryDate >= monday && entryDate <= now) {
        const label = entryDate.toLocaleDateString(copy.locale, { day: '2-digit', month: '2-digit' });
        const match = weekDays.find((wd) => wd.label === label);
        if (match) {
          match.signups += 1;
        }
      }
    });

    return weekDays.map((wd) => ({ day: wd.label, signups: wd.signups }));
  }, [copy.locale, users]);

  const sessionStatusData = [
    { name: language === 'vi' ? 'Đã hoàn thành' : 'Completed', value: safeStats.completed_sessions, color: '#10b981' },
    { name: language === 'vi' ? 'Đang hoạt động' : 'Open', value: Math.max(safeStats.total_sessions - safeStats.completed_sessions, 0), color: '#6366f1' },
  ];

  if (loading || !stats) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard Overview</h2>
        <p className="text-muted-foreground mt-2">{copy.subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card, i) => (
          <Card
            key={i}
            onClick={card.path ? () => navigate(card.path) : undefined}
            className={`border-border/50 bg-card/50 backdrop-blur-sm shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
              card.path
                ? 'cursor-pointer hover:border-accent/40 hover:shadow-accent/5'
                : 'hover:border-accent/20'
            }`}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-accent tracking-tight">{card.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{card.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="border-border/50 shadow-sm hover:shadow-md hover:border-accent/30 transition-all duration-300">
          <CardHeader>
            <CardTitle>{copy.recentGrowth}</CardTitle>
            <CardDescription>{copy.recentGrowthDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 bg-background/30 rounded-xl border border-border/30 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={recentUsersChart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminSignups" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#14b8a6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255, 255, 255, 0.05)" />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    className="text-[11px] fill-muted-foreground font-medium"
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    width={28}
                    className="text-[11px] fill-muted-foreground font-medium"
                  />
                  <Tooltip
                    cursor={{ stroke: 'rgba(20, 184, 166, 0.2)', strokeWidth: 1.5 }}
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-popover/90 backdrop-blur-md border border-border/50 p-3 rounded-lg shadow-xl text-xs space-y-1">
                            <p className="font-semibold text-muted-foreground">{label}</p>
                            <p className="font-black text-[#14b8a6] text-sm">
                              {payload[0].value} {language === 'vi' ? 'đăng ký' : 'signups'}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="signups"
                    stroke="#14b8a6"
                    strokeWidth={2.5}
                    fill="url(#adminSignups)"
                    activeDot={{ r: 6, fill: '#14b8a6', stroke: 'white', strokeWidth: 1.5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-6 space-y-4">
              {users.slice(0, 6).map((u) => (
                <div key={u.id} className="flex items-center justify-between border-b border-border pb-4 last:border-0 last:pb-0 hover:bg-muted/10 p-2 rounded-xl transition-all duration-200">
                  <div>
                    <p className="font-medium text-sm flex items-center gap-2">
                      {u.email}
                      {u.is_admin && <span className="bg-accent/10 text-accent text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">{copy.adminBadge}</span>}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 text-primary">
                      {new Date(u.created_at).toLocaleDateString(copy.locale)} · {u.provider} · {u.sessions_used ?? 0} sessions {u.avg_score != null ? `· ${formatScore(u.avg_score)}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6">
          <Card className="border-border/50 shadow-sm hover:shadow-md hover:border-accent/30 transition-all duration-300">
            <CardHeader>
              <CardTitle>{copy.sessionStatus}</CardTitle>
              <CardDescription>{copy.sessionStatusDescription}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sessionStatusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={4}
                    >
                      {sessionStatusData.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-popover/90 backdrop-blur-md border border-border/50 p-3 rounded-lg shadow-xl text-xs space-y-1">
                              <p className="font-semibold text-muted-foreground">{payload[0].name}</p>
                              <p className="font-black text-sm" style={{ color: data.color }}>
                                {payload[0].value} {language === 'vi' ? 'phiên' : 'sessions'}
                              </p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {sessionStatusData.map((item) => (
                  <div key={item.name} className="rounded-2xl border border-border/70 bg-muted/30 px-4 py-3 hover:border-accent/30 transition-all duration-300">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </div>
                    <div className="mt-1 text-xl font-bold">{item.value}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm hover:shadow-md hover:border-accent/30 transition-all duration-300">
            <CardHeader>
              <CardTitle>{copy.questionsDistribution}</CardTitle>
              <CardDescription>{copy.questionsDistributionDescription}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="h-64 bg-background/30 rounded-xl border border-border/30 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={questionRoleData} barCategoryGap={18} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="questionBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#14b8a6" stopOpacity={1} />
                        <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.8} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(255, 255, 255, 0.05)" />
                    <XAxis
                      dataKey="role"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                      className="text-[10px] fill-muted-foreground font-medium"
                      tickFormatter={(value) =>
                        value
                          .split(' ')
                          .map((part: string) => part.slice(0, 3).toUpperCase())
                          .join(' ')
                      }
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                      width={30}
                      className="text-[11px] fill-muted-foreground font-medium"
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255, 255, 255, 0.03)' }}
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-popover/90 backdrop-blur-md border border-border/50 p-3 rounded-lg shadow-xl text-xs space-y-1">
                              <p className="font-semibold text-muted-foreground capitalize">{label}</p>
                              <p className="font-black text-[#14b8a6] text-sm">
                                {payload[0].value} {language === 'vi' ? 'câu hỏi' : 'questions'}
                              </p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="count" fill="url(#questionBarGrad)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {questionLevelData.filter((item) => item.count > 0).map((item) => (
                  <div key={item.level} className="rounded-2xl border border-border/70 bg-card px-4 py-3 hover:border-accent/30 transition-all duration-300">
                    <div className="flex items-center justify-between">
                      <span className="text-sm capitalize text-muted-foreground">{item.level}</span>
                      <span className="text-lg font-bold text-accent">{item.count}</span>
                    </div>
                    <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-700"
                        style={{ width: `${Math.max((item.count / Math.max(safeStats.total_questions, 1)) * 100, 8)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
