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

const STATUS_LABELS: Record<OrderStatus, { text: string; color: string }> = {
  pending: { text: 'Pending Quote', color: 'var(--amber-text)' },
  quote_accepted: { text: 'Quote Accepted', color: 'var(--terracotta)' },
  received: { text: 'Picked Up / Received', color: 'var(--terracotta)' },
  stitching: { text: 'Stitching in Progress', color: 'var(--terracotta)' },
  ready: { text: 'Ready / Delivered', color: 'var(--sage)' },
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
  // Auth card mode & inputs
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginId, setLoginId] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginFeedback, setLoginFeedback] = useState<{
    type: 'error' | 'pending';
    message: string;
  } | null>(null);

  // New tailor registration inputs
  const [regName, setRegName] = useState('');
  const [regArea, setRegArea] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [registeredTailor, setRegisteredTailor] = useState<Tailor | null>(null);

  // Job queue modals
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

  // NOT LOGGED IN (OR REVOKED): SHOW CLEAN AUTH CARD WITH LOGIN & APPLY MODES
  if (!activeTailor) {
    return (
      <div className="mx-auto max-w-xl space-y-6 pb-16 pt-6 sm:pt-10">
        <div className="space-y-1.5 text-center">
          <p className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
            Ghatkopar East Partner Portal · Verified Tailors Only
          </p>
          <h1
            className="font-display text-3xl font-semibold tracking-tight sm:text-4xl"
            style={{ color: 'var(--ink-primary)' }}
          >
            Tailor Dashboard Access
          </h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Log in with your approved Tailor ID, or apply to join the ReWear Loop neighborhood
            network.
          </p>
        </div>

        <div
          className="rounded-2xl border p-5 sm:p-7"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {/* Mode Toggle: Tailor Login | Apply as New Tailor */}
          <div
            role="tablist"
            aria-label="Tailor authentication mode"
            className="mb-6 grid grid-cols-2 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setLoginFeedback(null);
              }}
              className="min-h-[42px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm"
              style={
                authMode === 'login'
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                    }
                  : { color: 'var(--ink-secondary)' }
              }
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
              className="min-h-[42px] cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm"
              style={
                authMode === 'register'
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                    }
                  : { color: 'var(--ink-secondary)' }
              }
            >
              Apply as New Tailor
            </button>
          </div>

          {authMode === 'login' ? (
            <div className="space-y-5">
              {loginFeedback && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border p-3.5 text-sm"
                  style={
                    loginFeedback.type === 'pending'
                      ? {
                          backgroundColor: 'var(--amber-soft)',
                          borderColor: 'var(--amber-text)',
                          color: 'var(--amber-text)',
                        }
                      : {
                          backgroundColor: 'var(--terracotta-soft)',
                          borderColor: 'var(--terracotta)',
                          color: 'var(--terracotta)',
                        }
                  }
                >
                  {loginFeedback.type === 'pending' && (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <p className="font-medium leading-snug">{loginFeedback.message}</p>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="tailor-login-id"
                    className="block text-sm font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Tailor ID
                  </label>
                  <input
                    id="tailor-login-id"
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="e.g., TLR-101"
                    className="font-mono-tabular min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="tailor-login-name"
                    className="block text-sm font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Tailor / Shop Name
                  </label>
                  <input
                    id="tailor-login-name"
                    type="text"
                    required
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder="e.g., Vicky Tailor"
                    className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="tailor-login-password"
                    className="block text-sm font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Password
                  </label>
                  <input
                    id="tailor-login-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="min-h-[46px] w-full cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                  style={{ backgroundColor: 'var(--terracotta)' }}
                >
                  Log In to Tailor Dashboard
                </button>
              </form>

              {/* Demo Credentials Hint Box */}
              <div
                className="space-y-2.5 rounded-xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Demo Pilot Tailor Credentials (Ghatkopar East)
                </p>
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular" style={{ color: 'var(--ink-primary)' }}>
                      TLR-101 / Vicky Tailor / vicky123
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleFillDemoAccount('TLR-101', 'Vicky Tailor', 'vicky123')
                      }
                      className="cursor-pointer font-semibold underline"
                      style={{ color: 'var(--sage)' }}
                    >
                      Use credentials
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular" style={{ color: 'var(--ink-primary)' }}>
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
                      className="cursor-pointer font-semibold underline"
                      style={{ color: 'var(--sage)' }}
                    >
                      Use credentials
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {registeredTailor && (
                <div
                  role="status"
                  className="space-y-2 rounded-xl border p-4 text-sm"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage)',
                  }}
                >
                  <p className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Application Submitted — Save Your Tailor ID:{' '}
                    <span
                      className="font-mono-tabular underline"
                      style={{ color: 'var(--terracotta)' }}
                    >
                      {registeredTailor.id}
                    </span>
                  </p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    {registeredTailor.name} ({registeredTailor.area}) has been registered with
                    status <strong>Pending Approval</strong>. An Admin must approve your account in
                    the Admin Impact tab before you can log in or receive repair orders.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setLoginId(registeredTailor.id);
                      setLoginName(registeredTailor.name);
                      setLoginPassword('');
                      setLoginFeedback(null);
                    }}
                    className="cursor-pointer text-xs font-semibold underline"
                    style={{ color: 'var(--sage)' }}
                  >
                    Go to Tailor Login with {registeredTailor.id} →
                  </button>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-shop-name"
                    className="block text-sm font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Shop / Tailor Name
                  </label>
                  <input
                    id="reg-shop-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g., Shanti Ladies & Gents Tailor"
                    className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-area"
                    className="block text-sm font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Ghatkopar Neighborhood / Street
                  </label>
                  <input
                    id="reg-area"
                    type="text"
                    required
                    value={regArea}
                    onChange={(e) => setRegArea(e.target.value)}
                    placeholder="e.g., Tilak Road, Sindhu Wadi, Ghatkopar East"
                    className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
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
                    className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                  style={{ backgroundColor: 'var(--sage)' }}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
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
    <div className="space-y-8 pb-16 pt-4 sm:pt-8">
      {/* Header + Scoped Tailor Info + Logout */}
      <section
        className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
            Approved Partner Tailor · <span className="font-mono-tabular">{activeTailor.id}</span>
          </p>
          <h1
            className="font-display text-3xl font-semibold tracking-tight sm:text-4xl"
            style={{ color: 'var(--ink-primary)' }}
          >
            {activeTailor.name}
          </h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            {activeTailor.area}
          </p>
        </div>

        <button
          type="button"
          onClick={onLogoutTailor}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 self-start whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition-colors sm:self-auto"
          style={{
            borderColor: 'var(--border-strong)',
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--ink-primary)',
          }}
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </section>

      {/* Summary Strip */}
      <section aria-label="Tailor summary metrics" className="kpi-grid">
        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Pending Requests
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--amber-text)' }}
          >
            {summary.pendingRequests}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Awaiting one-tap quote approval
          </p>
        </div>

        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Active Jobs
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--terracotta)' }}
          >
            {summary.activeJobs}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Accepted, received, or stitching
          </p>
        </div>

        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Total Earnings (after 10% commission)
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--sage)' }}
          >
            {formatRupees(summary.completedEarnings)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            +{formatRupees(summary.pipelineEarnings)} in active &amp; pending queue
          </p>
        </div>
      </section>

      {/* One-Tap Job Queue */}
      <section aria-labelledby="job-queue-heading" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2
            id="job-queue-heading"
            className="font-display text-2xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            One-Tap Job Queue
          </h2>
          <span className="font-mono-tabular text-xs" style={{ color: 'var(--ink-muted)' }}>
            {tailorOrders.length} assigned jobs
          </span>
        </div>

        {tailorOrders.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <p className="text-sm font-medium" style={{ color: 'var(--ink-secondary)' }}>
              No repair orders assigned to {activeTailor.name} yet. New bookings from Customer View
              will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {tailorOrders.map((order) => {
              const { finalTotal, tailorEarnings, commission } = calculateOrderFinancials(order);
              const statusMeta = STATUS_LABELS[order.status];

              return (
                <article
                  key={order.id}
                  className="rounded-2xl border p-5 sm:p-6"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    {/* Photo column */}
                    <div className="lg:col-span-3">
                      <div className={order.proofPhotoUrl ? 'grid grid-cols-2 gap-2' : ''}>
                        <div className="space-y-1">
                          <span
                            className="block text-[11px] font-medium"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            Before
                          </span>
                          <div
                            className="overflow-hidden rounded-xl border"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <SafeImage
                              src={order.damagePhotoUrl}
                              alt={`Damage photo for ${order.id}`}
                              className="aspect-[4/3] w-full object-cover"
                            />
                          </div>
                        </div>

                        {order.proofPhotoUrl && (
                          <div className="space-y-1">
                            <span
                              className="block text-[11px] font-medium"
                              style={{ color: 'var(--sage)' }}
                            >
                              After Proof
                            </span>
                            <div
                              className="overflow-hidden rounded-xl border"
                              style={{ borderColor: 'var(--sage)' }}
                            >
                              <SafeImage
                                src={order.proofPhotoUrl}
                                alt={`Finished repair proof for ${order.id}`}
                                className="aspect-[4/3] w-full object-cover"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Details & Actions column */}
                    <div className="flex flex-col justify-between gap-4 lg:col-span-9">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p
                              className="text-xs font-semibold"
                              style={{ color: statusMeta.color }}
                            >
                              {statusMeta.text} ·{' '}
                              <span className="font-mono-tabular">{order.id}</span>
                            </p>
                            <h3
                              className="mt-0.5 text-lg font-semibold"
                              style={{ color: 'var(--ink-primary)' }}
                            >
                              {order.garmentType} — {order.serviceName}
                              {order.isBulk ? ` (${order.quantity} pcs bulk)` : ''}
                            </h3>
                          </div>

                          <div className="text-left sm:text-right">
                            <p
                              className="font-mono-tabular text-xl font-semibold"
                              style={{ color: 'var(--ink-primary)' }}
                            >
                              {formatRupees(finalTotal)}
                            </p>
                            <p className="font-mono-tabular text-xs" style={{ color: 'var(--sage)' }}>
                              Net payout {formatRupees(tailorEarnings)} (10% fee{' '}
                              {formatRupees(commission)})
                            </p>
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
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
                          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            Customer note: “{order.customerNotes}”
                          </p>
                        )}

                        {order.quoteAdjustment !== 0 && (
                          <p className="text-xs font-medium" style={{ color: 'var(--amber-text)' }}>
                            Adjusted by{' '}
                            <span className="font-mono-tabular">
                              {order.quoteAdjustment > 0 ? '+' : '−'}
                              {formatRupees(Math.abs(order.quoteAdjustment))}
                            </span>
                            {order.quoteAdjustmentNote ? ` — ${order.quoteAdjustmentNote}` : ''}
                          </p>
                        )}
                      </div>

                      {/* One-Tap Action Row */}
                      <div
                        className="flex flex-wrap items-center gap-2.5 border-t pt-4"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'quote_accepted')}
                            className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                            style={{ backgroundColor: 'var(--terracotta)' }}
                          >
                            Accept Quote
                          </button>
                        )}

                        {order.status === 'quote_accepted' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'received')}
                            className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                            style={{ backgroundColor: 'var(--sage)' }}
                          >
                            Mark Picked Up / Received
                          </button>
                        )}

                        {order.status === 'received' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(order.id, 'stitching')}
                            className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                            style={{ backgroundColor: 'var(--sage)' }}
                          >
                            Start Stitching
                          </button>
                        )}

                        {order.status === 'stitching' && (
                          <button
                            type="button"
                            onClick={() => openProofModal(order)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                            style={{ backgroundColor: 'var(--terracotta)' }}
                          >
                            <Camera className="h-4 w-4" aria-hidden="true" />
                            Mark Ready (Upload Proof)
                          </button>
                        )}

                        {(order.status === 'pending' || order.status === 'quote_accepted') && (
                          <button
                            type="button"
                            onClick={() => openAdjustModal(order)}
                            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--ink-primary)',
                            }}
                          >
                            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                            Adjust Quote
                          </button>
                        )}

                        {order.status === 'ready' && (
                          <span
                            className="inline-flex items-center gap-1.5 text-sm font-semibold"
                            style={{ color: 'var(--sage)' }}
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="adjust-quote-title"
                  className="font-display text-xl font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Adjust Quote · {adjustingOrder.id}
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {adjustingOrder.garmentType} — {adjustingOrder.serviceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingOrder(null)}
                aria-label="Close quote adjustment dialog"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="mt-5 space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="quote-adjust-input"
                  className="block text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Price Adjustment (₹)
                </label>
                <div className="flex flex-wrap gap-2">
                  {[-20, -10, 0, 10, 20, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAdjustAmount(preset)}
                      className="font-mono-tabular min-h-[36px] cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold"
                      style={
                        adjustAmount === preset
                          ? {
                              backgroundColor: 'var(--terracotta)',
                              borderColor: 'var(--terracotta)',
                              color: '#ffffff',
                            }
                          : {
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--ink-primary)',
                            }
                      }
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
                  className="font-mono-tabular min-h-[44px] w-full rounded-lg border px-3.5 py-2 text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="quote-adjust-note"
                  className="block text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Short Reason Note
                </label>
                <input
                  id="quote-adjust-note"
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="e.g., Heavy metal zipper + inner lining reinforcement"
                  className="min-h-[44px] w-full rounded-lg border px-3.5 py-2 text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                />
              </div>

              <div
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)' }}
              >
                <span style={{ color: 'var(--ink-secondary)' }}>Updated Order Total</span>
                <span
                  className="font-mono-tabular font-semibold"
                  style={{ color: 'var(--terracotta)' }}
                >
                  {formatRupees(
                    calculateOrderFinancials({
                      ...adjustingOrder,
                      quoteAdjustment: adjustAmount,
                    }).finalTotal
                  )}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAdjustingOrder(null)}
                  className="min-h-[44px] cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold text-white"
                  style={{ backgroundColor: 'var(--terracotta)' }}
                >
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border p-5 sm:p-6"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="proof-modal-title"
                  className="font-display text-xl font-semibold"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Before &amp; After Repair Proof
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Upload a photo of the completed repair for {proofOrder.id} before marking Ready /
                  Delivered.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofOrder(null)}
                aria-label="Close proof upload dialog"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Before (Customer Damage Photo)
                </span>
                <div
                  className="overflow-hidden rounded-xl border"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <SafeImage
                    src={proofOrder.damagePhotoUrl}
                    alt={`Damage photo for ${proofOrder.id}`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold" style={{ color: 'var(--sage)' }}>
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
                  <div className="space-y-2">
                    <div
                      className="overflow-hidden rounded-xl border"
                      style={{ borderColor: 'var(--sage)' }}
                    >
                      <img
                        src={proofPhotoUrl}
                        alt="Finished repair proof preview"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => proofInputRef.current?.click()}
                      className="cursor-pointer text-xs font-semibold underline"
                      style={{ color: 'var(--sage)' }}
                    >
                      Replace photo
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => proofInputRef.current?.click()}
                    disabled={isCompressingProof}
                    className="flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-center"
                    style={{
                      borderColor: 'var(--sage)',
                      backgroundColor: 'var(--sage-soft)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    <Camera className="h-6 w-6" style={{ color: 'var(--sage)' }} aria-hidden="true" />
                    <span className="text-xs font-semibold">
                      {isCompressingProof
                        ? 'Compressing photo...'
                        : 'Upload Finished Stitch Photo'}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      Required to complete job
                    </span>
                  </button>
                )}
              </div>
            </div>

            {proofError && (
              <p className="mt-3 text-xs font-medium" style={{ color: 'var(--terracotta)' }}>
                {proofError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setProofOrder(null)}
                className="min-h-[44px] cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink-secondary)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmComplete}
                disabled={!proofPhotoUrl || isCompressingProof}
                className="min-h-[44px] cursor-pointer rounded-xl px-5 py-2 text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
                style={{ backgroundColor: 'var(--sage)' }}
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
