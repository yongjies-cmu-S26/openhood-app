import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { Button } from '../components/Button';
import { ConfirmSheet } from '../components/ConfirmSheet';
import { DecisionChip, FindingStatusChip } from '../components/StatusChip';
import { FINDINGS } from '../data/findings';
import { formatMoney } from '../data/money';
import { VISIT } from '../data/visit';
import { approvedTotal, findingTotal, undecided } from '../state/selectors';
import { useVisit } from '../state/VisitContext';
import { currentConfirmation } from '../state/workflow';

export default function Review() {
  const { state, dispatch } = useVisit();
  const navigate = useNavigate();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const receipt = currentConfirmation(state.workflow);
  const decisions = receipt?.decisions ?? state.decisions;
  const openFindings = undecided(decisions);
  const remaining = openFindings.length;
  const remainingTotal = openFindings.reduce((sum, f) => sum + findingTotal(f), 0);

  async function approveAllRemaining() {
    if (saving || remaining === 0) return;
    setSaving(true);
    const next = await dispatch({ type: 'approveUndecided', ids: openFindings.map((finding) => finding.id) });
    setSaving(false);
    setBulkOpen(false);
    if (!next) return;
    navigate('/done');
  }

  return (
    <>
      <BackLink to="/" label="Main page" />
      <div className="page-head">
        <div className="oh-label">Customer</div>
        <h1 className="oh-h1">Review repairs</h1>
        <p className="oh-small">{receipt ? 'Your choices were shared with the service advisor in this demo.' : 'Choose for each item, then review and confirm your choices. This is a sample estimate.'}</p>
      </div>
      {FINDINGS.map((f) => {
        const decision = decisions[f.id];
        return (
          <article key={f.id} className={`oh-finding review-item${f.status === 'soon' ? ' oh-finding--amber' : ''}`}>
            <div className="review-item__head">
              <h2 className="oh-h3">{f.title}</h2>
              <span className="oh-price" style={{ fontSize: 18 }}>
                {formatMoney(findingTotal(f))}
              </span>
            </div>
            <div className="oh-cluster">
              <FindingStatusChip status={f.status} />
              {decision && <DecisionChip decision={decision} />}
            </div>
            <div className="review-item__actions">
              {!receipt && (decision ? (
                <Button variant="text" aria-label={`Change decision for ${f.title}`} onClick={() => dispatch({ type: 'decide', id: f.id, decision: null })}>
                  Change decision
                </Button>
              ) : (
                <Button variant="secondary" small to={`/review/${f.id}`}>
                  Review &amp; decide
                </Button>
              ))}
              <Button variant="text" to={`/wait/${f.id}`} aria-label={`Can ${f.title.toLowerCase()} wait?`}>
                Can it wait?
              </Button>
            </div>
          </article>
        );
      })}
      <section className="oh-panel stack">
        <div className="total-bar">
          <span className="oh-h3">Approved total</span>
          <span className="oh-price" data-testid="approved-total">
            {formatMoney(receipt?.approvedAmount ?? approvedTotal(decisions))}
          </span>
        </div>
        <p className="oh-small">{receipt ? 'Decisions confirmed.' : remaining === 0 ? 'Every item has a decision.' : `${remaining} of ${FINDINGS.length} items still need a decision.`}</p>
      </section>
      {!receipt && remaining > 0 && (
        <Button block disabled={saving} onClick={() => setBulkOpen(true)}>
          {remaining === FINDINGS.length
            ? `Approve all recommended · ${formatMoney(remainingTotal)}`
            : `Approve remaining (${remaining}) · ${formatMoney(remainingTotal)}`}
        </Button>
      )}
      <Button variant={!receipt && remaining > 0 ? 'secondary' : 'primary'} to="/done" block>
        {receipt ? 'View confirmation' : 'See decision summary'}
      </Button>
      <ConfirmSheet
        open={bulkOpen && !receipt && remaining > 0}
        title={remaining === FINDINGS.length ? 'Approve all recommended repairs?' : `Approve ${remaining} remaining repair${remaining > 1 ? 's' : ''}?`}
        eyebrow={VISIT.ro}
        confirmLabel={`Approve · ${formatMoney(remainingTotal)}`}
        confirmDisabled={saving}
        onConfirm={approveAllRemaining}
        onClose={() => setBulkOpen(false)}
      >
        <p className="oh-small" style={{ color: 'var(--oh-ink)' }}>
          Review and confirm your choices on the next screen. This demo records your decisions for a sample visit.
        </p>
        <div className="oh-lines">
          {openFindings.map((f) => (
            <div key={f.id}>
              <span>{f.title}</span>
              <span>{formatMoney(findingTotal(f))}</span>
            </div>
          ))}
        </div>
        <div className="oh-total">
          <span className="oh-h3">Total</span>
          <span className="oh-price">{formatMoney(remainingTotal)}</span>
        </div>
      </ConfirmSheet>
    </>
  );
}
