import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { TelemetryProgressPoint } from '@/lib/interview-progress';
import { prefersReducedMotion } from '@/lib/motion';
import type { ReviewCopy } from './copy';

const ProgressChart = ({ points, copy }: { points: TelemetryProgressPoint[]; copy: ReviewCopy }) => {
  const animate = !prefersReducedMotion();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))' }} />
        <YAxis unit="%" tickLine={false} axisLine={false} tick={{ fill: 'hsl(var(--muted-foreground))' }} />
        <Tooltip contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderColor: 'hsl(var(--border))' }} />
        <Legend formatter={(name) => <span className="text-foreground">{name}</span>} />
        <Area type="monotone" name={copy.gaze} dataKey="gaze" stroke="#0e7490" fill="#06b6d4" fillOpacity={0.15} strokeWidth={2} isAnimationActive={animate} />
        <Area type="monotone" name={copy.confidence} dataKey="confidence" stroke="#d97706" fill="#f59e0b" fillOpacity={0.15} strokeWidth={2} isAnimationActive={animate} />
      </AreaChart>
    </ResponsiveContainer>
  );
};

export default ProgressChart;
