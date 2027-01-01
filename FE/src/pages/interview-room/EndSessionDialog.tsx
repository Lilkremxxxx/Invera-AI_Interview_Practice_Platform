import { Loader2 } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { RoomCopy } from './copy';

interface EndSessionDialogProps {
  copy: RoomCopy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isCompleting: boolean;
  onConfirm: () => void;
}

export const EndSessionDialog = ({ copy, open, onOpenChange, isCompleting, onConfirm }: EndSessionDialogProps) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent className="sm:max-w-md">
      <AlertDialogHeader>
        <AlertDialogTitle>{copy.confirmEndTitle}</AlertDialogTitle>
        <AlertDialogDescription>{copy.confirmEnd}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isCompleting}>{copy.cancel}</AlertDialogCancel>
        <AlertDialogAction
          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          disabled={isCompleting}
          onClick={(event) => {
            event.preventDefault();
            onConfirm();
          }}
        >
          {isCompleting ? <Loader2 className="w-4 h-4 animate-spin" /> : copy.confirm}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
