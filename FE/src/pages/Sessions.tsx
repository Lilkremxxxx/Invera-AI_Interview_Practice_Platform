import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SessionRows } from '@/components/sessions/SessionRows';
import { Download, Loader2, Search } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuthContext } from '@/contexts/AuthContext';
import { sessionsApi, SessionOut } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { roleLabelMap } from '@/lib/mock-data';
import { canExportSessions } from '@/lib/plans';
import { useToast } from '@/hooks/use-toast';
import {
  clearPendingSessionCompletion,
  readPendingSessionCompletion,
  type PendingSessionCompletion,
} from '@/lib/session-completion';

const Sessions = () => {
  const { user } = useAuthContext();
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const copy = {
    loadError: language === 'vi' ? 'Không thể tải danh sách phiên. Vui lòng thử lại.' : 'Unable to load sessions. Please try again.',
    exportFailed: language === 'vi' ? 'Không thể xuất thông tin các phiên luyện tập lúc này.' : 'Unable to export all sessions right now.',
    exportingAll: language === 'vi' ? 'Đang xuất...' : 'Exporting...',
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<string | null>(null);
  const [isExportingAll, setIsExportingAll] = useState(false);
  const [pendingCompletion, setPendingCompletion] = useState<PendingSessionCompletion | null>(null);
  const canExport = canExportSessions(user);

  useEffect(() => {
    setPendingCompletion(readPendingSessionCompletion());
  }, []);

  const { data: sessions = [], isLoading, error, dataUpdatedAt } = useQuery<SessionOut[]>({
    queryKey: ['sessions'],
    queryFn: sessionsApi.list,
    refetchInterval: (query) => {
      if (pendingCompletion) {
        return 3000;
      }
      const sessList = query.state.data;
      if (sessList && sessList.some(s => s.status === 'COMPLETED' && !s.evaluation_report)) {
        return 5000;
      }
      return false;
    },
  });

  useEffect(() => {
    if (!pendingCompletion) return;

    const targetSession = sessions.find((session) => session.id === pendingCompletion.sessionId);
    if (targetSession && targetSession.status === 'COMPLETED') {
      clearPendingSessionCompletion();
    }
    // The interview room removes the marker as well, when finishing the session failed.
    if (!readPendingSessionCompletion()) setPendingCompletion(null);
  }, [pendingCompletion, sessions, dataUpdatedAt]);

  const query = searchQuery.trim().toLowerCase();
  const filteredSessions = sessions.filter((session) => {
    const names = Object.values(roleLabelMap[session.role] ?? { en: session.role });
    return names.some((name) => name.toLowerCase().includes(query)) && (!filterMode || session.mode === filterMode);
  });

  const handleExportAll = async () => {
    setIsExportingAll(true);
    try {
      const { blob, filename } = await sessionsApi.downloadAllPdf();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || 'invera-sessions-export.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: copy.exportFailed,
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsExportingAll(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t('sessions', 'title')}</h1>
          <p className="text-muted-foreground">{t('sessions', 'subtitle')}</p>
        </div>
        {canExport && (
          <Button variant="outline" onClick={handleExportAll} disabled={isExportingAll}>
            <Download className="w-4 h-4" />
            {isExportingAll ? copy.exportingAll : t('sessions', 'exportAll')}
          </Button>
        )}
      </div>

      {/* Always in the page, because a screen reader announces only what changes inside. */}
      <div role="status" className="empty:!mt-0">
        {pendingCompletion && (
          <div className="flex gap-3 rounded-xl border border-border bg-card p-4">
            <Loader2 className="mt-0.5 h-5 w-5 shrink-0 text-foreground motion-safe:animate-spin" aria-hidden />
            <div>
              <p className="font-semibold text-foreground">
                {language === 'vi' ? 'Hãy chờ chút Invera chấm điểm cho bạn' : 'Please wait while Invera grades your session'}
              </p>
              <p className="text-sm text-muted-foreground">
                {language === 'vi'
                  ? 'Phiên của bạn đang được hoàn tất ở nền.'
                  : 'Your session is being finalized in the background.'}
              </p>
            </div>
          </div>
        )}
      </div>

      <div>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              placeholder={t('sessions', 'searchPlaceholder')}
              aria-label={t('sessions', 'searchPlaceholder')}
              className="h-11 pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-1">
            {([[null, t('sessions', 'all')], ['camera', 'Camera'], ['live', 'Live session']] as [string | null, string][]).map(([mode, label]) => (
              <Button
                key={label}
                variant={filterMode === mode ? 'default' : 'ghost'}
                aria-pressed={filterMode === mode}
                onClick={() => setFilterMode(mode)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 text-foreground motion-safe:animate-spin" />
          </div>
        ) : error ? (
          <p className="py-12 text-destructive">{copy.loadError}</p>
        ) : filteredSessions.length === 0 ? (
          <div className="py-12">
            <h2 className="text-lg font-semibold text-foreground">{t('sessions', 'noFound')}</h2>
            <p className="mb-5 mt-1 text-muted-foreground">
              {searchQuery || filterMode ? t('sessions', 'adjustFilter') : t('sessions', 'getStarted')}
            </p>
            <Button variant="accent" asChild>
              <Link to="/app/new">{t('sessions', 'newSession')}</Link>
            </Button>
          </div>
        ) : (
          <SessionRows sessions={filteredSessions} />
        )}
      </div>
    </div>
  );
};

export default Sessions;
