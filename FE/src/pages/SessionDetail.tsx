import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { useAuthContext } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { canExportSessions } from '@/lib/plans';
import { AnswerTimeline } from './session-detail/AnswerTimeline';
import { getReviewCopy } from './session-detail/copy';
import { CriteriaPanel } from './session-detail/CriteriaPanel';
import { NonVerbalPanels } from './session-detail/NonVerbalPanels';
import { ReportSection } from './session-detail/ReportSection';
import { buildTurns, groupCriteria, speakingStats } from './session-detail/review-model';
import { ReviewHeader } from './session-detail/ReviewHeader';
import { ReviewNotice } from './session-detail/ReviewNotice';
import { ReviewSkeleton } from './session-detail/ReviewSkeleton';
import { ReviewUnavailable } from './session-detail/ReviewUnavailable';
import { ScoreSummary } from './session-detail/ScoreSummary';
import { SpeakingIndicators } from './session-detail/SpeakingIndicators';
import type { Highlight } from './session-detail/Transcript';
import { useSessionReview } from './session-detail/use-session-review';

const SessionDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { language } = useLanguage();
  const { session, state, reload } = useSessionReview(id);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const copy = getReviewCopy(language);

  if (state === 'loading') return <ReviewSkeleton label={copy.loading} />;
  if (state === 'notFound' || state === 'error' || !session) {
    return <ReviewUnavailable state={state === 'notFound' ? 'notFound' : 'error'} copy={copy} onRetry={reload} />;
  }

  const turns = buildTurns(session, language);
  const stats = speakingStats(turns);

  return (
    <div className="space-y-10">
      <ReviewHeader session={session} copy={copy} canExport={canExportSessions(user)} onContinue={() => navigate(`/app/interview/${id}`)} />
      <ScoreSummary session={session} state={state} copy={copy} />
      <ReviewNotice state={state} turns={turns} copy={copy} />
      {state !== 'empty' && (
        <div className="grid items-start gap-10 xl:grid-cols-2">
          {/* Stays in view next to the answers, so a quote is never far from its transcript. */}
          <div className="min-w-0 xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto xl:p-1">
            <CriteriaPanel
              groups={groupCriteria(turns, language)}
              upgradeHint={turns.find((turn) => turn.feedback?.upgradeHint)?.feedback?.upgradeHint}
              language={language}
              copy={copy}
              onShow={({ turn, range }) => range && setHighlight({ turnKey: turn.key, range })}
            />
          </div>
          <div className="min-w-0 space-y-10">
            {stats && <SpeakingIndicators stats={stats} copy={copy} />}
            <AnswerTimeline turns={turns} language={language} copy={copy} highlight={highlight} />
          </div>
        </div>
      )}
      <NonVerbalPanels questions={session.questions} answers={session.answers} mode={session.mode} copy={copy} />
      <ReportSection session={session} copy={copy} />
      <div className="flex justify-center">
        <Button variant="accent" className="h-11 text-sidebar" asChild>
          <Link to="/app/new">{copy.newSession}</Link>
        </Button>
      </div>
    </div>
  );
};

export default SessionDetail;
