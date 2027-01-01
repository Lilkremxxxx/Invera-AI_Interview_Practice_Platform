import { getLocalizedQuestionCategory, getLocalizedQuestionText, type QuestionOut, type SessionDetail } from '@/lib/api';
import { cn } from '@/lib/utils';
import { getLevelLabel, getRoleLabel, type RoomLanguage } from './copy';

interface InterviewerCardProps {
  session: SessionDetail;
  question?: QuestionOut;
  language: RoomLanguage;
}

export const InterviewerCard = ({ session, question, language }: InterviewerCardProps) => (
  <div className="bg-card rounded-2xl border p-5 sm:p-6 md:p-8">
    <div className="flex items-center gap-4 mb-6">
      <div className="relative">
        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl gradient-accent flex items-center justify-center">
          <span className="text-2xl sm:text-3xl">🤖</span>
        </div>
        <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-success flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-success-foreground animate-pulse" />
        </div>
      </div>
      <div className="min-w-0">
        <h3 className="font-semibold text-foreground text-base sm:text-lg">AI Interviewer</h3>
        <p className="text-xs sm:text-sm text-muted-foreground capitalize">
          {getRoleLabel(session)} • {getLevelLabel(session)}
        </p>
      </div>
    </div>

    {question && (
      <div className="bg-muted/50 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className={cn(
            "px-2 py-0.5 rounded-full text-xs font-medium",
            question.difficulty === 'easy' ? "bg-success/20 text-success" :
            question.difficulty === 'medium' ? "bg-warning/20 text-warning" :
            "bg-destructive/20 text-destructive"
          )}>
            {question.difficulty}
          </span>
          <span className="text-xs text-muted-foreground">{getLocalizedQuestionCategory(question, language)}</span>
        </div>
        <p className="text-foreground text-base sm:text-lg leading-relaxed">
          "{getLocalizedQuestionText(question, language)}"
        </p>
      </div>
    )}
  </div>
);
