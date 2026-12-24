import { severityBand } from '../lib/format';

export function Severity({ score, large = false }: { score: number; large?: boolean }) {
  return (
    <span className={`severity severity-${severityBand(score)} ${large ? 'severity-lg' : ''}`}>
      <span className="sr-only">Severity </span>
      {score.toFixed(1)}
    </span>
  );
}
