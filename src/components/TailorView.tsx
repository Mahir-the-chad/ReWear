import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  LogOut,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import {
  calculateOrderFinancials,
  formatRupees,
} from '../data/pilotData';
import { OrderStatus, RepairOrder, Tailor } from '../types';
import { compressImageToDataUrl } from '../utils/imageCompression';
import { SafeImage } from './SafeImage';

interface TailorViewProps {
  tailors: Tailor[];
  orders: RepairOrder[];
  loggedInTailorId: string | null;
  onLoginTailor: (tailorId: string) => void;
  onLogoutTailor: () => void;
  onRegisterTailor: (draft: { name: string; area: string; password: string }) => Tailor;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onAdjustQuote: (orderId: string, adjustment: number, note: string) => void;
  onCompleteWithProof: (orderId: string, proofPhotoUrl: string) => void;
}

const STATUS_META: Record<OrderStatus, { text: string; className: string }> = {
  pending: { text: 'Pending Quote', className: 'status-text status-pending' },
  quote_accepted: { text: 'Quote Accepted', className: 'status-text status-active' },
  received: { text: 'Picked Up / Received', className: 'status-text status-active' },
  stitching: { text: 'Stitching in Progress', className: 'status-text status-active' },
  ready: { text: 'Ready / Delivered', className: 'status-text status-ready' },
};

const STATUS_PRIORITY: Record<OrderStatus, number> = {
  pending: 0,
  quote_accepted: 1,
  received: 2,
  stitching: 3,
  ready: 4,
};

export function TailorView({
  tailors,
  orders,
  loggedInTailorId,
  onLoginTailor,
  onLogoutTailor,
  onRegisterTailor,
  onUpdateStatus,
  onAdjustQuote,
  onCompleteWithProof,
}: TailorViewProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginId, setLoginId] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginFeedback, setLoginFeedback] = useState<{
    type: 'error' | 'pending';
    message: string;
  } | null>(null);

  const [regName, setRegName] = useState('');
  const [regArea, setRegArea] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [registeredTailor, setRegisteredTailor] = useState<Tailor | null>(null);

  const [adjustingOrder, setAdjustingOrder] = useState<RepairOrder | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<number>(0);
  const [adjustNote, setAdjustNote] = useState<string>('');

  const [proofOrder, setProofOrder] = useState<RepairOrder | null>(null);
  const [proofPhotoUrl, setProofPhotoUrl] = useState<string>('');
  const [proofError, setProofError] = useState<string>('');
  const [isCompressingProof, setIsCompressingProof] = useState(false);
  const proofInputRef = useRef<HTMLInputElement | null>(null);

  const activeTailor = useMemo(() => {
    if (!loggedInTailorId) return null;
    const found = tailors.find((t) => t.id === loggedInTailorId);
    if (!found || found.status !== 'approved') return null;
    return found;
  }, [tailors, loggedInTailorId]);

  const tailorOrders = useMemo(() => {
    if (!activeTailor) return [];
    return orders
      .filter((o) => o.tailorId === activeTailor.id)
      .sort((a, b) => {
        const diff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [orders, activeTailor]);

  const summary = useMemo(() => {
    let pendingRequests = 0;
    let activeJobs = 0;
    let completedEarnings = 0;
    let pipelineEarnings = 0;

    for (const order of tailorOrders) {
      const { tailorEarnings } = calculateOrderFinancials(order);
      if (order.status === 'pending') {
        pendingRequests += 1;
        pipelineEarnings += tailorEarnings;
      } else if (order.status === 'ready') {
        completedEarnings += tailorEarnings;
      } else {
        activeJobs += 1;
        pipelineEarnings += tailorEarnings;
      }
    }

    return { pendingRequests, activeJobs, completedEarnings, pipelineEarnings };
  }, [tailorOrders]);

  const handleLoginSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setLoginFeedback(null);

    const normalizedId = loginId.trim().toLowerCase();
    const normalizedName = loginName.trim().toLowerCase();
    const enteredPassword = loginPassword;

    const matched = tailors.find(
      (t) =>
        t.id.trim().toLowerCase() === normalizedId &&
        t.name.trim().toLowerCase() === normalizedName &&
        t.password === enteredPassword
    );

    if (!matched) {
      setLoginFeedback({
        type: 'error',
        message:
          'Tailor ID, Shop Name, and Password do not match any registered record. Check all three fields and try again.',
      });
      return;
    }

    if (matched.status === 'pending') {
      setLoginFeedback({
        type: 'pending',
        message: `Your tailor account (ID: ${matched.id}) is currently pending Admin approval. You cannot accept repair orders until approved.`,
      });
      return;
    }

    if (matched.status === 'rejected') {
      setLoginFeedback({
        type: 'error',
        message: `Your tailor account (ID: ${matched.id}) has been rejected or revoked by Admin. You cannot access the job queue unless re-approved.`,
      });
      return;
    }

    onLoginTailor(matched.id);
    setLoginPassword('');
  };

  const handleFillDemoAccount = (id: string, name: string, password: string) => {
    setAuthMode('login');
    setLoginId(id);
    setLoginName(name);
    setLoginPassword(password);
    setLoginFeedback(null);
  };

  const handleRegisterSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = regName.trim();
    const trimmedArea = regArea.trim();
    if (!trimmedName || !trimmedArea || !regPassword) return;

    const created = onRegisterTailor({
      name: trimmedName,
      area: trimmedArea,
      password: regPassword,
    });

    setRegisteredTailor(created);
    setRegName('');
    setRegArea('');
    setRegPassword('');
  };

  const openAdjustModal = (order: RepairOrder) => {
    setAdjustingOrder(order);
    setAdjustAmount(order.quoteAdjustment);
    setAdjustNote(order.quoteAdjustmentNote ?? '');
  };

  const handleSaveAdjustment = (event: React.FormEvent) => {
    event.preventDefault();
    if (!adjustingOrder) return;
    onAdjustQuote(adjustingOrder.id, adjustAmount, adjustNote.trim());
    setAdjustingOrder(null);
  };

  const openProofModal = (order: RepairOrder) => {
    setProofOrder(order);
    setProofPhotoUrl('');
    setProofError('');
  };

  const handleProofFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProofError('');
    setIsCompressingProof(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setProofPhotoUrl(compressed);
    } catch (err) {
      setProofError(
        err instanceof Error ? err.message : 'Unable to process this photo. Please try another.'
      );
    } finally {
      setIsCompressingProof(false);
    }
  };

  const handleConfirmComplete = () => {
    if (!proofOrder || !proofPhotoUrl) return;
    onCompleteWithProof(proofOrder.id, proofPhotoUrl);
    setProofOrder(null);
    setProofPhotoUrl('');
    setProofError('');
  };

  // NOT LOGGED IN: SHOW AUTH CARD
  if (!activeTailor) {
    return (
      <div className="auth-shell">
        <div className="auth-header">
          <p className="eyebrow-label">Ghatkopar East Partner Portal · Verified Tailors Only</p>
          <h1 className="dashboard-title">Tailor Dashboard Access</h1>
          <p className="section-subtitle">
            Log in with your approved Tailor ID, or apply to join the ReWear Loop neighborhood
            network.
          </p>
        </div>

        <div className="auth-card">
          <div
            role="tablist"
            aria-label="Tailor authentication mode"
            className="segmented-bar segmented-bar-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setLoginFeedback(null);
              }}
              className={authMode === 'login' ? 'segmented-tab is-active' : 'segmented-tab'}
            >
              Tailor Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => {
                setAuthMode('register');
                setLoginFeedback(null);
              }}
              className={authMode === 'register' ? 'segmented-tab is-active' : 'segmented-tab'}
            >
              Apply as New Tailor
            </button>
          </div>

          {authMode === 'login' ? (
            <div>
              {loginFeedback && (
                <div
                  role="alert"
                  className={
                    loginFeedback.type === 'pending'
                      ? 'alert-banner alert-banner-amber'
                      : 'alert-banner alert-banner-terracotta'
                  }
                  style={{ marginBottom: 18 }}
                >
                  <div className="alert-row">
                    {loginFeedback.type === 'pending' && (
                      <Clock size={16} style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
                    )}
                    <p style={{ fontWeight: 600 }}>{loginFeedback.message}</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="auth-form">
                <div className="field-group">
                  <label htmlFor="tailor-login-id" className="field-label">
                    Tailor ID
                  </label>
                  <input
                    id="tailor-login-id"
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="e.g., TLR-101"
                    className="form-input font-mono-tabular"
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="tailor-login-name" className="field-label">
                    Tailor / Shop Name
                  </label>
                  <input
                    id="tailor-login-name"
                    type="text"
                    required
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder="e.g., Vicky Tailor"
                    className="form-input"
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="tailor-login-password" className="field-label">
                    Password
                  </label>
                  <input
                    id="tailor-login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="form-input"
                  />
                </div>

                <button type="submit" className="btn-primary btn-block">
                  Log In to Tailor Dashboard
                </button>
              </form>

              <div className="demo-hint-box">
                <p className="demo-hint-title">Demo Pilot Tailor Credentials (Ghatkopar East)</p>
                <div className="demo-cred-row">
                  <span className="font-mono-tabular">TLR-101 / Vicky Tailor / vicky123</span>
                  <button
                    type="button"
                    onClick={() => handleFillDemoAccount('TLR-101', 'Vicky Tailor', 'vicky123')}
                    className="btn-link btn-link-sage"
                  >
                    Use credentials
                  </button>
                </div>
                <div className="demo-cred-row">
                  <span className="font-mono-tabular">
                    TLR-102 / Concept Tailors (90 Feet Rd) / concept123
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleFillDemoAccount(
                        'TLR-102',
                        'Concept Tailors (90 Feet Rd)',
                        'concept123'
                      )
                    }
                    className="btn-link btn-link-sage"
                  >
                    Use credentials
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div>
              {registeredTailor && (
                <div
                  role="status"
                  className="alert-banner alert-banner-sage"
                  style={{ marginBottom: 18 }}
                >
                  <p style={{ fontWeight: 600 }}>
                    Application Submitted — Save Your Tailor ID:{' '}
                    <span
                      className="font-mono-tabular"
                      style={{ color: 'var(--terracotta)', textDecoration: 'underline' }}
                    >
                      {registeredTailor.id}
                    </span>
                  </p>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                    {registeredTailor.name} ({registeredTailor.area}) has been registered with
                    status <strong>Pending Approval</strong>. An Admin must approve your account in
                    the Admin Impact tab before you can log in or receive repair orders.
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setLoginId(registeredTailor.id);
                        setLoginName(registeredTailor.name);
                        setLoginPassword('');
                        setLoginFeedback(null);
                      }}
                      className="btn-link btn-link-sage"
                    >
                      Go to Tailor Login with {registeredTailor.id} →
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="auth-form">
                <div className="field-group">
                  <label htmlFor="reg-shop-name" className="field-label">
                    Shop / Tailor Name
                  </label>
                  <input
                    id="reg-shop-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g., Shanti Ladies & Gents Tailor"
                    className="form-input"
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="reg-area" className="field-label">
                    Ghatkopar Neighborhood / Street
                  </label>
                  <input
                    id="reg-area"
                    type="text"
                    required
                    value={regArea}
                    onChange={(e) => setRegArea(e.target.value)}
                    placeholder="e.g., Tilak Road, Sindhu Wadi, Ghatkopar East"
                    className="form-input"
                  />
                </div>

                <div className="field-group">
                  <label htmlFor="reg-password" className="field-label">
                    Create Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={4}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimum 4 characters"
                    className="form-input"
                  />
                </div>

                <button type="submit" className="btn-sage btn-block">
                  <UserPlus size={16} aria-hidden="true" />
                  Submit Tailor Application
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  }

  // LOGGED-IN SCOPED TAILOR DASHBOARD
  return (
    <div className="dashboard-stack">
      <section className="dashboard-header">
        <div>
          <p className="eyebrow-label">
            Approved Partner Tailor · <span className="font-mono-tabular">{activeTailor.id}</span>
          </p>
          <h1 className="dashboard-title">{activeTailor.name}</h1>
          <p className="section-subtitle">{activeTailor.area}</p>
        </div>

        <button type="button" onClick={onLogoutTailor} className="btn-secondary">
          <LogOut size={16} aria-hidden="true" />
          Logout
        </button>
      </section>

      <section aria-label="Tailor summary metrics" className="kpi-grid">
        <div className="kpi-card">
          <p className="kpi-label">Pending Requests</p>
          <p className="kpi-value kpi-value-amber">{summary.pendingRequests}</p>
          <p className="kpi-sub">Awaiting one-tap quote approval</p>
        </div>

        <div className="kpi-card">
          <p className="kpi-label">Active Jobs</p>
          <p className="kpi-value kpi-value-terracotta">{summary.activeJobs}</p>
          <p className="kpi-sub">Accepted, received, or stitching</p>
        </div>

        <div className="kpi-card">
          <p className="kpi-label">Total Earnings (after 10% commission)</p>
          <p className="kpi-value kpi-value-sage">{formatRupees(summary.completedEarnings)}</p>
          <p className="kpi-sub">
            +{formatRupees(summary.pipelineEarnings)} in active &amp; pending queue
          </p>
        </div>
      </section>

      <section aria-labelledby="job-queue-heading" className="section-block">
        <div className="section-header-row">
          <h2 id="job-queue-heading" className="section-title">
            One-Tap Job Queue
          </h2>
          <span className="section-meta-note font-mono-tabular">
            {tailorOrders.length} assigned jobs
          </span>
        </div>

        {tailorOrders.length === 0 ? (
          <div className="empty-state-box">
            No repair orders assigned to {activeTailor.name} yet. New bookings from Customer View
            will appear here immediately.
          </div>
        ) : (
          <div className="cards-stack">
            {tailorOrders.map((order) => {
              const { finalTotal, tailorEarnings, commission } = calculateOrderFinancials(order);
              const statusMeta = STATUS_META[order.status];

              return (
                <article key={order.id} className="order-card">
                  <div className="tailor-job-grid">
                    <div className={order.proofPhotoUrl ? 'proof-pair-grid' : ''}>
                      <div className="proof-slot">
                        <span className="proof-slot-label">Before</span>
                        <div className="photo-preview-frame">
                          <SafeImage
                            src={order.damagePhotoUrl}
                            alt={`Damage photo for ${order.id}`}
                            className="photo-preview-img"
                          />
                        </div>
                      </div>

                      {order.proofPhotoUrl && (
                        <div className="proof-slot">
                          <span className="proof-slot-label proof-slot-label-sage">
                            After Proof
                          </span>
                          <div className="photo-preview-frame photo-preview-frame-sage">
                            <SafeImage
                              src={order.proofPhotoUrl}
                              alt={`Finished repair proof for ${order.id}`}
                              className="photo-preview-img"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="tailor-job-body">
                      <div>
                        <div className="tailor-job-top">
                          <div>
                            <p className={statusMeta.className}>
                              {statusMeta.text} ·{' '}
                              <span className="font-mono-tabular">{order.id}</span>
                            </p>
                            <h3 className="order-title" style={{ marginTop: 4 }}>
                              {order.garmentType} — {order.serviceName}
                              {order.isBulk ? ` (${order.quantity} pcs bulk)` : ''}
                            </h3>
                          </div>

                          <div className="tailor-payout-block">
                            <p className="tailor-payout-total">{formatRupees(finalTotal)}</p>
                            <p className="tailor-payout-net">
                              Net payout {formatRupees(tailorEarnings)} (10% fee{' '}
                              {formatRupees(commission)})
                            </p>
                          </div>
                        </div>

                        <p className="order-meta-line">
                          <span>Customer: {order.customerName}</span>
                          {' · '}
                          <span>
                            {order.handoffMethod === 'pickup'
                              ? 'Pickup & Delivery around Tilak Rd / Pant Nagar (+₹30)'
                              : 'Self Drop-off (₹0)'}
                          </span>
                          {' · '}
                          <span>{order.timeSlot}</span>
                        </p>

                        {order.customerNotes && (
                          <p className="field-helper" style={{ marginTop: 6 }}>
                            Customer note: “{order.customerNotes}”
                          </p>
                        )}

                        {order.quoteAdjustment !== 0 && (
                          <p className="order-note-amber">
                            Adjusted by{' '}
                            <span className="font-mono-tabular">
                              {order.quoteAdjustment > 0 ? '+' : '−'}
                              {formatRupees(Math.abs(order.quoteAdjustment))}
                            </span>
                            {order.quoteAdjustmentNote ? ` — ${order.quoteAdjustmentNote}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="tailor-action-row">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'quote_accepted')}
                            className="btn-primary"
                          >
                            Accept Quote
                          </button>
                        )}

                        {order.status === 'quote_accepted' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'received')}
                            className="btn-sage"
                          >
                            Mark Picked Up / Received
                          </button>
                        )}

                        {order.status === 'received' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'stitching')}
                            className="btn-sage"
                          >
                            Start Stitching
                          </button>
                        )}

                        {order.status === 'stitching' && (
                          <button
                            type="button"
                            onClick={() => openProofModal(order)}
                            className="btn-primary"
                          >
                            <Camera size={16} aria-hidden="true" />
                            Mark Ready (Upload Proof)
                          </button>
                        )}

                        {(order.status === 'pending' || order.status === 'quote_accepted') && (
                          <button
                            type="button"
                            onClick={() => openAdjustModal(order)}
                            className="btn-secondary"
                          >
                            <SlidersHorizontal size={15} aria-hidden="true" />
                            Adjust Quote
                          </button>
                        )}

                        {order.status === 'ready' && (
                          <span className="completed-proof-label">
                            <Check size={16} aria-hidden="true" />
                            Completed with Before &amp; After proof
                            {order.actualTurnaroundHrs
                              ? ` · ${order.actualTurnaroundHrs} hrs turnaround`
                              : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ADJUST QUOTE MODAL */}
      {adjustingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="adjust-quote-title"
          onClick={() => setAdjustingOrder(null)}
          className="modal-backdrop"
        >
          <div onClick={(e) => e.stopPropagation()} className="modal-dialog">
            <div className="modal-header">
              <div>
                <h3 id="adjust-quote-title" className="modal-title">
                  Adjust Quote · {adjustingOrder.id}
                </h3>
                <p className="field-helper">
                  {adjustingOrder.garmentType} — {adjustingOrder.serviceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingOrder(null)}
                aria-label="Close quote adjustment dialog"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSaveAdjustment}
              className="auth-form"
              style={{ marginTop: 18 }}
            >
              <div className="field-group">
                <label htmlFor="quote-adjust-input" className="field-label">
                  Price Adjustment (₹)
                </label>
                <div className="preset-row">
                  {[-20, -10, 0, 10, 20, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAdjustAmount(preset)}
                      className={adjustAmount === preset ? 'preset-btn is-active' : 'preset-btn'}
                    >
                      {preset > 0 ? `+₹${preset}` : preset < 0 ? `−₹${Math.abs(preset)}` : '₹0'}
                    </button>
                  ))}
                </div>

                <input
                  id="quote-adjust-input"
                  type="number"
                  min={-100}
                  max={300}
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(Number(e.target.value) || 0)}
                  className="form-input font-mono-tabular"
                />
              </div>

              <div className="field-group">
                <label htmlFor="quote-adjust-note" className="field-label">
                  Short Reason Note
                </label>
                <input
                  id="quote-adjust-note"
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="e.g., Heavy metal zipper + inner lining reinforcement"
                  className="form-input"
                />
              </div>

              <div
                className="price-row"
                style={{
                  background: 'var(--bg-canvas)',
                  padding: '10px 14px',
                  borderRadius: 10,
                }}
              >
                <span>Updated Order Total</span>
                <span
                  className="font-mono-tabular"
                  style={{ fontWeight: 600, color: 'var(--terracotta)' }}
                >
                  {formatRupees(
                    calculateOrderFinancials({
                      ...adjustingOrder,
                      quoteAdjustment: adjustAmount,
                    }).finalTotal
                  )}
                </span>
              </div>

              <div className="modal-footer" style={{ marginTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setAdjustingOrder(null)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANDATORY BEFORE & AFTER PROOF MODAL */}
      {proofOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="proof-modal-title"
          onClick={() => setProofOrder(null)}
          className="modal-backdrop"
        >
          <div onClick={(e) => e.stopPropagation()} className="modal-dialog modal-dialog-wide">
            <div className="modal-header">
              <div>
                <h3 id="proof-modal-title" className="modal-title">
                  Before &amp; After Repair Proof
                </h3>
                <p className="field-helper">
                  Upload a photo of the completed repair for {proofOrder.id} before marking Ready /
                  Delivered.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofOrder(null)}
                aria-label="Close proof upload dialog"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>

            <div className="form-two-col" style={{ marginTop: 18 }}>
              <div className="proof-slot">
                <span className="proof-slot-label">Before (Customer Damage Photo)</span>
                <div className="photo-preview-frame">
                  <SafeImage
                    src={proofOrder.damagePhotoUrl}
                    alt={`Damage photo for ${proofOrder.id}`}
                    className="photo-preview-img"
                  />
                </div>
              </div>

              <div className="proof-slot">
                <span className="proof-slot-label proof-slot-label-sage">
                  After (Required Finished Repair Photo)
                </span>
                <input
                  ref={proofInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleProofFileChange}
                  className="sr-only"
                />
                {proofPhotoUrl ? (
                  <div className="field-group">
                    <div className="photo-preview-frame photo-preview-frame-sage">
                      <img
                        src={proofPhotoUrl}
                        alt="Finished repair proof preview"
                        className="photo-preview-img"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => proofInputRef.current?.click()}
                      className="btn-link btn-link-sage"
                      style={{ alignSelf: 'flex-start' }}
                    >
                      Replace photo
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => proofInputRef.current?.click()}
                    disabled={isCompressingProof}
                    className="upload-dropzone upload-dropzone-sage"
                  >
                    <Camera size={22} color="#3b5d47" aria-hidden="true" />
                    <span className="upload-dropzone-title">
                      {isCompressingProof
                        ? 'Compressing photo...'
                        : 'Upload Finished Stitch Photo'}
                    </span>
                    <span className="upload-dropzone-sub">Required to complete job</span>
                  </button>
                )}
              </div>
            </div>

            {proofError && (
              <p className="field-error" style={{ marginTop: 12 }}>
                {proofError}
              </p>
            )}

            <div className="modal-footer">
              <button
                type="button"
                onClick={() => setProofOrder(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmComplete}
                disabled={!proofPhotoUrl || isCompressingProof}
                className="btn-sage"
              >
                Complete &amp; Mark Ready
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
