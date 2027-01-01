import { Progress } from '@/components/ui/progress';

export const ModelLoadingCard = ({ label, progress }: { label: string; progress: number }) => (
  <div className="bg-card rounded-2xl border p-8 flex flex-col items-center justify-center space-y-4 shadow-sm min-h-[300px]">
    <div className="relative">
      <div className="w-16 h-16 rounded-full border-4 border-accent/20 border-t-accent animate-spin" />
      <div className="absolute inset-0 flex items-center justify-center text-xl">🤖</div>
    </div>
    <div className="text-center space-y-2 max-w-sm">
      <p className="font-semibold text-foreground text-sm">{label}</p>
      <Progress value={progress} className="h-1.5 w-48 mx-auto" />
      <p className="text-xs text-muted-foreground">{progress}% completed</p>
    </div>
  </div>
);
