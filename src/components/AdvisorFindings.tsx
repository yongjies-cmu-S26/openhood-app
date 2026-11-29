import type { AdvisorVisit, VisitStatus } from '../data/advisorVisits';
import type { Decision } from '../data/types';
import { formatMoney } from '../data/money';
import { DecisionChip, FindingStatusChip, STATUS_LABEL, StatusChip } from './StatusChip';

export function AdvisorFindings({ findings, status, showNotes, decisions }: {
  findings: AdvisorVisit['findings'];
  status?: VisitStatus;
  showNotes?: boolean;
  /** the customer's confirmed decision for each finding, keyed by finding title */
  decisions?: Partial<Record<string, Decision>>;
}) {
  return (
    <ul className="advisor-findings">
      {findings.map((finding) => (
        <li key={finding.title}>
          <div className="advisor-finding-line">
            <span>{finding.title}</span>
            <span className="oh-data">{formatMoney(finding.cost)}</span>
          </div>
          {status === 'pickup' ? (
            <>
              <StatusChip tone="ok" label="Completed" />
              <span className="oh-caption">Original urgency · {STATUS_LABEL[finding.status]}</span>
            </>
          ) : (
            <span className="oh-cluster">
              <FindingStatusChip status={finding.status} />
              {decisions?.[finding.title] && <DecisionChip decision={decisions[finding.title]!} />}
            </span>
          )}
          {showNotes && finding.note && <p className="oh-small">{finding.note}</p>}
        </li>
      ))}
    </ul>
  );
}
