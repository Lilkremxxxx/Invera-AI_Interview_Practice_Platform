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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import type { RoomCopy } from './copy';

interface EndSessionDialogProps {
  copy: RoomCopy;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isRecording: boolean;
  isCompleting: boolean;
  onConfirm: () => void;
}

/** The End button and its question. Together, so that the focus returns to the button when the user stays. */
export const EndSessionDialog = ({ copy, open, onOpenChange, isRecording, isCompleting, onConfirm }: EndSessionDialogProps) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogTrigger asChild>
      <Button variant="outline" className="h-11 hover:text-foreground">{copy.end}</Button>
    </AlertDialogTrigger>
    <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl sm:max-w-md">
      <AlertDialogHeader>
        <AlertDialogTitle>{copy.confirmEndTitle}</AlertDialogTitle>
        <AlertDialogDescription>{copy.confirmEnd}{isRecording && ` ${copy.confirmEndRecording}`}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter className="gap-2 sm:space-x-0">
        <AlertDialogCancel className="mt-0 h-11 hover:text-foreground" disabled={isCompleting}>{copy.cancel}</AlertDialogCancel>
        <AlertDialogAction
          className="h-11 bg-red-700 text-white hover:bg-red-800"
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
