import { ArrowLeft, Download, Play } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { getLevelLabel, getRoleLabel } from '@/pages/interview-room/copy';
import type { SessionDetail } from '@/lib/api';
import type { ReviewCopy } from './copy';
import { useSessionExport } from './use-session-export';

export function ReviewHeader({ session, copy, canExport, onContinue }: {
  session: SessionDetail;
  copy: ReviewCopy;
  canExport: boolean;
  onContinue: () => void;
}) {
  const { isExporting, exportAs } = useSessionExport(session.id, copy.exportFailed);
  const status = session.status !== 'COMPLETED'
    ? copy.statusInProgress
    : session.evaluation_report || session.avg_score == null ? copy.statusCompleted : copy.statusGrading;

  return (
    <header className="space-y-4">
      <Link
        to="/app/sessions"
        className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {copy.back}
      </Link>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">{copy.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
            <span className="font-medium text-foreground">{getRoleLabel(session)}</span>
            <span aria-hidden>•</span>
            <span>{getLevelLabel(session)}</span>
            <span aria-hidden>•</span>
            <time dateTime={session.created_at}>{new Date(session.created_at).toLocaleDateString(copy.locale)}</time>
            <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">{status}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {session.status === 'IN_PROGRESS' && (
            <Button variant="accent" className="h-11 text-sidebar" onClick={onContinue}>
              <Play aria-hidden />
              {copy.continue}
            </Button>
          )}
          {canExport && (['docx', 'pdf'] as const).map((format) => (
            <Button
              key={format}
              variant="outline"
              className="h-11 hover:text-foreground"
              disabled={isExporting}
              onClick={() => exportAs(format)}
            >
              <Download aria-hidden />
              {isExporting ? copy.exporting : format === 'pdf' ? copy.exportPdf : copy.exportDocx}
            </Button>
          ))}
        </div>
      </div>
    </header>
  );
}
