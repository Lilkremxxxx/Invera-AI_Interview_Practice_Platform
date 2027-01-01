import { AlertCircle, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import type { RoomCopy } from './copy';

export const SessionNotFound = ({ copy }: { copy: RoomCopy }) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-6">
          <AlertCircle className="w-10 h-10 text-destructive" />
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-2">{copy.sessionNotFound}</h2>
        <p className="text-muted-foreground mb-6">
          {copy.sessionNotFoundBody}
        </p>
        <div className="flex gap-3 justify-center">
          <Button variant="outline" onClick={() => navigate('/app/sessions')}>
            <ArrowLeft className="w-4 h-4" />
            {copy.sessionList}
          </Button>
          <Button variant="accent" onClick={() => navigate('/app/new')}>
            {copy.newSession}
          </Button>
        </div>
      </div>
    </div>
  );
};
