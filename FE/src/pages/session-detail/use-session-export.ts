import { useState } from 'react';

import { useToast } from '@/hooks/use-toast';
import { sessionsApi } from '@/lib/api';

export function useSessionExport(id: string, failedMessage: string) {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const exportAs = async (format: 'pdf' | 'docx') => {
    setIsExporting(true);
    try {
      const { blob, filename } = await (format === 'pdf' ? sessionsApi.downloadPdf(id) : sessionsApi.downloadDocx(id));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || `invera-session-${id.slice(0, 8)}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast({
        title: failedMessage,
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return { isExporting, exportAs };
}
