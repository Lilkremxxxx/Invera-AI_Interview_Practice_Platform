import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { SessionRows } from '@/components/sessions/SessionRows';
import { Button } from '@/components/ui/button';
import { useAuthContext } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { sessionsApi, type SessionOut, type TelemetrySessionOverviewOut } from '@/lib/api';
import { buildTelemetryAnswerReplay } from '@/lib/interview-progress';
import { roleLabelMap } from '@/lib/mock-data';
import { formatPlanLabel, formatPlanStatus } from '@/lib/plans';
import { cn } from '@/lib/utils';

type Days = 7 | 30;

const RECENT_ROWS = 5;
/** Above this many columns the figures on top of them would touch. */
const MAX_LABELLED_COLUMNS = 12;

const newestFirst = (left: { created_at: string }, right: { created_at: string }) => Date.parse(right.created_at) - Date.parse(left.created_at);

const shortDate = (value: string) => {
  const date = new Date(value);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const getCopy = (vi: boolean) => ({
  greeting: (name: string) => (vi ? `Xin chào, ${name}` : `Hi, ${name}`),
  resumeTitle: vi ? 'Bạn còn một buổi đang dở' : 'You have an unfinished session',
  resume: vi ? 'Mở buổi đang dở' : 'Open unfinished session',
  firstTitle: vi ? 'Nói câu trả lời đầu tiên' : 'Say your first answer',
  nextTitle: vi ? 'Luyện thêm một buổi' : 'Practise one more session',
  lastScore: (role: string, score: string) => (vi ? `Buổi có điểm gần nhất: ${role}, ${score}/10.` : `Your last scored session: ${role}, ${score}/10.`),
  lastReview: vi ? 'Xem lại buổi đó' : 'Review that session',
  noSessionsLeft: vi ? 'Bạn đã dùng hết số phiên phỏng vấn' : 'You have run out of sessions',
  currentPlan: vi ? 'Gói hiện tại:' : 'Current plan:',
  buyMore: vi ? 'Hãy mua thêm phiên hoặc nâng cấp gói để tiếp tục luyện tập.' : 'Buy more sessions or upgrade your plan to continue practising.',
  upgrade: vi ? 'Nâng cấp gói' : 'Upgrade plan',

  results: vi ? 'Kết quả' : 'Results',
  role: vi ? 'Vị trí' : 'Role',
  range: vi ? 'Khoảng thời gian' : 'Period',
  days: (days: number) => (vi ? `${days} ngày` : `${days} days`),
  averageOf: (count: number) => (vi ? `Trung bình của ${count} buổi có điểm` : `Average of ${count} scored ${count === 1 ? 'session' : 'sessions'}`),
  noAverage: vi ? 'Chưa có buổi nào có điểm' : 'No scored session yet',
  totals: (sessions: number, finished: number, questions: number) => (vi
    ? `${sessions} buổi, ${finished} buổi đã xong, ${questions} câu hỏi`
    : `${sessions} ${sessions === 1 ? 'session' : 'sessions'}, ${finished} finished, ${questions} ${questions === 1 ? 'question' : 'questions'}`),
  scoreBySession: vi ? 'Điểm từng buổi' : 'Score by session',
  recent: vi ? 'Buổi gần đây' : 'Recent sessions',
  viewAll: vi ? 'Xem tất cả' : 'View all',
  emptyRange: vi ? 'Không có buổi nào trong khoảng này.' : 'No session in this period.',

  delivery: vi ? 'Cách bạn nói và ngồi trước camera' : 'How you speak and sit on camera',
  deliveryFrom: (date: string, answers: number) => (vi
    ? `Buổi ngày ${date}, đo trên ${answers} câu trả lời.`
    : `Session of ${date}, measured on ${answers} ${answers === 1 ? 'answer' : 'answers'}.`),
  deliveryEmpty: vi ? 'Chưa có đủ dữ liệu camera để hiển thị phần này.' : 'There are no camera measurements for this selection yet.',
  measure: vi ? 'Chỉ số' : 'Measure',
  thisSession: vi ? 'Buổi này' : 'This session',
  change: vi ? 'So với buổi trước' : 'Change since last session',
  history: vi ? 'Qua các buổi' : 'Across sessions',
  same: vi ? 'Không đổi' : 'No change',
  better: vi ? 'tốt hơn' : 'better',
  worse: vi ? 'kém hơn' : 'worse',
  byAnswer: vi ? 'Từng câu trả lời' : 'Answer by answer',
  answer: vi ? 'Câu' : 'Answer',
  followUp: vi ? 'câu hỏi thêm' : 'follow-up',
  score: vi ? 'Điểm' : 'Score',
  notScored: vi ? 'Không có điểm' : 'Not scored',
  notMeasured: vi ? 'Không đo' : 'Not measured',
  eyeContact: vi ? 'Giao tiếp mắt' : 'Eye contact',
  confidence: vi ? 'Độ tự tin' : 'Confidence',
  measures: [
    { key: 'gaze', label: vi ? 'Giao tiếp mắt' : 'Eye contact', unit: '%', better: 1 },
    { key: 'posture', label: vi ? 'Tư thế' : 'Posture', unit: '%', better: 1 },
    { key: 'confidence', label: vi ? 'Độ tự tin' : 'Confidence', unit: '%', better: 1 },
    { key: 'blink', label: vi ? 'Chớp mắt' : 'Blink', unit: '%', better: -1 },
    { key: 'tension', label: vi ? 'Căng thẳng' : 'Tension', unit: '%', better: -1 },
    { key: 'wpm', label: vi ? 'Tốc độ nói' : 'Pace', unit: vi ? ' từ/phút' : ' words/min', better: 0 },
    { key: 'fillers', label: vi ? 'Từ đệm' : 'Fillers', unit: vi ? ' từ' : ' words', better: -1 },
  ] as const,
});

type Copy = ReturnType<typeof getCopy>;

const Heading = ({ children }: { children: string }) => (
  <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">{children}</h2>
);

function Choices<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'min-h-10 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            option === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Oldest session on the left. The label reads out the same figures. */
function ScoreColumns({ sessions, label }: { sessions: SessionOut[]; label: string }) {
  const labelled = sessions.length <= MAX_LABELLED_COLUMNS;
  return (
    <div
      role="img"
      aria-label={`${label}: ${sessions.map((session) => `${shortDate(session.created_at)} ${session.avg_score!.toFixed(1)}`).join(', ')}`}
      className="flex h-44 min-w-0 items-end gap-1.5 sm:gap-3 lg:h-52 lg:flex-1"
    >
      {sessions.map((session) => (
        <div key={session.id} data-testid="score-column" className="flex h-full min-w-0 max-w-28 flex-1 flex-col justify-end text-center">
          {labelled && <span className="mb-1.5 text-sm font-semibold tabular-nums text-foreground">{session.avg_score!.toFixed(1)}</span>}
          {/* 2% keeps a real zero visible. */}
          <span className="rounded-t-md bg-accent" style={{ height: `${Math.max(2, session.avg_score! * 7.5)}%` }} />
          {labelled && <span className="mt-2 truncate text-xs tabular-nums text-muted-foreground">{shortDate(session.created_at)}</span>}
        </div>
      ))}
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((value, index) => [4 + (index * 112) / (values.length - 1), 20 - ((value - low) / span) * 16]);
  const [x, y] = points[points.length - 1];
  return (
    <svg aria-hidden viewBox="0 0 120 24" className="h-6 w-[120px] text-foreground">
      <polyline points={points.map((point) => point.join()).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x} cy={y} r="3.5" className="fill-accent" />
    </svg>
  );
}

const cell = 'py-3 pr-4 text-left align-middle';

function Delivery({ sessions, copy }: { sessions: TelemetrySessionOverviewOut[]; copy: Copy }) {
  const [latest, previous] = sessions;
  const oldestFirst = [...sessions].reverse();

  const change = (now: number, before: number, better: number) => {
    const delta = now - before;
    if (delta === 0) return copy.same;
    const signed = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`;
    return better === 0 ? signed : `${signed}, ${delta * better > 0 ? copy.better : copy.worse}`;
  };

  return (
    <div className="grid gap-x-16 gap-y-10 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <table className="w-full self-start text-sm">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className={cn(cell, 'font-normal')}>{copy.measure}</th>
            <th scope="col" className={cn(cell, 'font-normal')}>{copy.thisSession}</th>
            {previous && <th scope="col" className={cn(cell, 'font-normal')}>{copy.change}</th>}
            {previous && <th scope="col" className={cn(cell, 'hidden font-normal sm:table-cell')}>{copy.history}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border border-y border-border text-foreground">
          {copy.measures.map(({ key, label, unit, better }) => (
            <tr key={key}>
              <th scope="row" className={cn(cell, 'font-semibold')}>{label}</th>
              <td className={cn(cell, 'whitespace-nowrap tabular-nums')}>
                <span className="text-lg font-bold">{latest.summary[key]}</span>{unit}
              </td>
              {previous && <td className={cn(cell, 'tabular-nums')}>{change(latest.summary[key], previous.summary[key], better)}</td>}
              {previous && <td className={cn(cell, 'hidden sm:table-cell')}><Sparkline values={oldestFirst.map(({ summary }) => summary[key])} /></td>}
            </tr>
          ))}
        </tbody>
      </table>

      <div>
        <h3 className="font-semibold text-foreground">{copy.byAnswer}</h3>
        <table className="mt-1 w-full text-sm">
          <thead className="text-muted-foreground">
            <tr>
              {[copy.answer, copy.score, copy.eyeContact, copy.confidence].map((name) => <th key={name} scope="col" className={cn(cell, 'font-normal')}>{name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-border border-y border-border text-foreground">
            {buildTelemetryAnswerReplay(latest).map((point, index) => (
              <tr key={`${point.label}-${index}`}>
                <th scope="row" className={cn(cell, 'font-semibold')}>
                  {point.label}
                  {point.isFollowUp && <span className="block font-normal text-muted-foreground">{copy.followUp}</span>}
                </th>
                <td className={cn(cell, 'tabular-nums')}>{point.score === null ? copy.notScored : `${point.score.toFixed(1)}/10`}</td>
                {point.isMeasured ? (
                  <>
                    <td className={cn(cell, 'tabular-nums')}>{point.gaze}%</td>
                    <td className={cn(cell, 'tabular-nums')}>{point.confidence}%</td>
                  </>
                ) : (
                  <td colSpan={2} className={cn(cell, 'text-muted-foreground')}>{copy.notMeasured}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Dashboard = () => {
  const { t, language } = useLanguage();
  const { user } = useAuthContext();
  const copy = getCopy(language === 'vi');
  const roleName = (role: string) => roleLabelMap[role]?.[language] ?? role;

  const { data: unsorted = [], isLoading } = useQuery<SessionOut[]>({ queryKey: ['sessions'], queryFn: sessionsApi.list });
  const { data: telemetryOverview } = useQuery({ queryKey: ['telemetry-overview'], queryFn: sessionsApi.telemetryOverview });

  const sessions = [...unsorted].sort(newestFirst);
  const roles = [...new Set(sessions.map(({ role }) => role))];
  const [chosenRole, setRole] = useState<string | null>(null);
  const [days, setDays] = useState<Days>(30);
  const role = chosenRole ?? roles[0];

  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const isShown = (session: { role: string; created_at: string }) => session.role === role && Date.parse(session.created_at) >= cutoff;

  const shown = sessions.filter(isShown);
  const finished = shown.filter(({ status }) => status === 'COMPLETED');
  // The average is null when no answer could be scored. That is not a 0, so these sessions stay out of every figure.
  const scored = finished.filter(({ avg_score }) => avg_score != null);
  const average = scored.length ? scored.reduce((sum, { avg_score }) => sum + avg_score!, 0) / scored.length : null;
  const questions = shown.reduce((sum, { question_count }) => sum + (question_count ?? 0), 0);
  // Without an answer that has camera numbers the summary is all zeros.
  const measured = (telemetryOverview?.sessions ?? []).filter((session) => isShown(session) && session.summary.answer_count).sort(newestFirst);

  const name = user?.full_name || user?.email?.split('@')[0];
  const canStart = user?.can_start_new_session ?? true;
  const unfinished = sessions.find(({ status }) => status === 'IN_PROGRESS');
  const lastScored = sessions.find(({ status, avg_score }) => status === 'COMPLETED' && avg_score != null);

  return (
    <div className="mx-auto max-w-[1400px] space-y-12">
      <section className="rounded-3xl bg-accent p-6 text-accent-foreground sm:p-8 lg:p-10">
        {name && <p className="font-medium">{copy.greeting(name)}</p>}
        <h1 className="mt-1 text-balance font-display text-3xl font-extrabold tracking-tight [font-stretch:112%] sm:text-4xl lg:text-5xl">
          {isLoading ? t('dashboard', 'title') : unfinished ? copy.resumeTitle : sessions.length ? copy.nextTitle : copy.firstTitle}
        </h1>
        {!canStart && !user?.is_admin && (
          <p className="mt-3 max-w-2xl text-pretty leading-7">
            <strong>{copy.noSessionsLeft}.</strong> {copy.currentPlan} {formatPlanLabel(user, language)}, {formatPlanStatus(user, language)}. {copy.buyMore}
          </p>
        )}
        {unfinished ? (
          <p className="mt-3 leading-7">{roleName(unfinished.role)}, {shortDate(unfinished.created_at)}</p>
        ) : lastScored && (
          <p className="mt-3 leading-7">
            {copy.lastScore(roleName(lastScored.role), lastScored.avg_score!.toFixed(1))}{' '}
            <Link to={`/app/sessions/${lastScored.id}`} className="font-semibold underline underline-offset-4">{copy.lastReview}</Link>
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {unfinished && (
            <Button size="lg" className="bg-sidebar text-white hover:bg-sidebar/90" asChild>
              <Link to={`/app/sessions/${unfinished.id}`}>{copy.resume}</Link>
            </Button>
          )}
          <Button
            size="lg"
            className={unfinished ? 'border border-accent-foreground/40 bg-transparent text-accent-foreground shadow-none hover:bg-accent-foreground/10' : 'bg-sidebar text-white hover:bg-sidebar/90'}
            asChild
          >
            <Link to={canStart ? '/app/new' : '/app/upgrade'}>{canStart ? t('dashboard', 'newSession') : copy.upgrade}</Link>
          </Button>
        </div>
      </section>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-foreground motion-safe:animate-spin" />
        </div>
      ) : sessions.length === 0 ? (
        <p className="text-muted-foreground">{t('dashboard', 'noSessions')}</p>
      ) : (
        <>
          <section>
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
              <Heading>{copy.results}</Heading>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {roles.length > 1 && <Choices<string> label={copy.role} options={roles.map((item): [string, string] => [item, roleName(item)])} value={role} onChange={setRole} />}
                <Choices<Days> label={copy.range} options={([7, 30] as Days[]).map((item): [Days, string] => [item, copy.days(item)])} value={days} onChange={setDays} />
              </div>
            </div>

            {shown.length === 0 ? (
              <p className="mt-6 text-muted-foreground">{copy.emptyRange}</p>
            ) : (
              <>
                <div className="mt-8 flex flex-col gap-10 lg:flex-row lg:items-end lg:gap-16">
                  <div className="lg:w-72">
                    {average !== null && (
                      <p className="font-display text-7xl font-extrabold leading-none tracking-tight tabular-nums text-foreground [font-stretch:112%]">
                        {average.toFixed(1)}<span className="text-3xl">/10</span>
                      </p>
                    )}
                    <p className="mt-4 font-medium text-foreground">{average === null ? copy.noAverage : copy.averageOf(scored.length)}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{copy.totals(shown.length, finished.length, questions)}</p>
                  </div>
                  {scored.length > 0 && <ScoreColumns sessions={[...scored].reverse()} label={copy.scoreBySession} />}
                </div>

                <div className="mb-3 mt-12 flex items-baseline justify-between gap-4">
                  <h3 className="text-lg font-semibold text-foreground">{copy.recent}</h3>
                  <Link to="/app/sessions" className="py-2 text-sm font-semibold text-foreground underline underline-offset-4">{copy.viewAll}</Link>
                </div>
                <SessionRows sessions={shown.slice(0, RECENT_ROWS)} />
              </>
            )}
          </section>

          <section>
            <Heading>{copy.delivery}</Heading>
            <p className="mb-6 mt-2 text-muted-foreground">
              {measured.length ? copy.deliveryFrom(shortDate(measured[0].created_at), measured[0].summary.answer_count) : copy.deliveryEmpty}
            </p>
            {measured.length > 0 && <Delivery sessions={measured} copy={copy} />}
          </section>
        </>
      )}
    </div>
  );
};

export default Dashboard;
