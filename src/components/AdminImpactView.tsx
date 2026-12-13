import React, { useMemo, useState } from 'react';
import { Lock, LogOut, RotateCcw } from 'lucide-react';
import {
  ADMIN_DEMO_PIN,
  WASTE_SAVED_KG_PER_GARMENT,
  calculateOrderFinancials,
  findTailorById,
  formatRupees,
} from '../data/pilotData';
import { OrderStatus, RepairOrder, Tailor, TailorStatus } from '../types';

interface AdminImpactViewProps {
  orders: RepairOrder[];
  tailors: Tailor[];
  isAdminLoggedIn: boolean;
  onAdminLogin: () => void;
  onAdminLogout: () => void;
  onUpdateTailorStatus: (tailorId: string, status: TailorStatus) => void;
  onResetDemoData: () => void;
}

const ORDER_STATUS_META: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: 'Pending Quote', className: 'status-text status-pending' },
  quote_accepted: { label: 'Quote Accepted', className: 'status-text status-active' },
  received: { label: 'Picked Up / Received', className: 'status-text status-active' },
  stitching: { label: 'Stitching', className: 'status-text status-active' },
  ready: { label: 'Ready / Delivered', className: 'status-text status-ready' },
};

const TAILOR_STATUS_META: Record<TailorStatus, { label: string; className: string }> = {
  pending: { label: 'Pending Approval', className: 'status-text status-pending' },
  approved: { label: 'Approved', className: 'status-text status-approved' },
  rejected: { label: 'Rejected / Revoked', className: 'status-text status-rejected' },
};

const TAILOR_SORT_PRIORITY: Record<TailorStatus, number> = {
  pending: 0,
  approved: 1,
  rejected: 2,
};

export function AdminImpactView({
  orders,
  tailors,
  isAdminLoggedIn,
  onAdminLogin,
  onAdminLogout,
  onUpdateTailorStatus,
  onResetDemoData,
}: AdminImpactViewProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);

  const sortedTailors = useMemo(() => {
    return [...tailors].sort((a, b) => {
      const diff = TAILOR_SORT_PRIORITY[a.status] - TAILOR_SORT_PRIORITY[b.status];
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
  }, [tailors]);

  const metrics = useMemo(() => {
    const completedOrders = orders.filter((o) => o.status === 'ready');
    const garmentsKeptInUse = completedOrders.reduce((sum, o) => sum + o.quantity, 0);
    const wasteSavedKg = garmentsKeptInUse * WASTE_SAVED_KG_PER_GARMENT;

    let totalValue = 0;
    let totalGarmentsAllOrders = 0;
    let totalCommission = 0;
    let completedCommission = 0;

    for (const order of orders) {
      const { finalTotal, commission } = calculateOrderFinancials(order);
      totalValue += finalTotal;
      totalGarmentsAllOrders += order.quantity;
      totalCommission += commission;
      if (order.status === 'ready') {
        completedCommission += commission;
      }
    }

    const avgRepairCost =
      totalGarmentsAllOrders > 0 ? Math.round(totalValue / totalGarmentsAllOrders) : 0;

    const turnaroundValues = completedOrders
      .map((o) => o.actualTurnaroundHrs)
      .filter((h): h is number => typeof h === 'number' && h > 0);
    const avgTurnaroundHrs =
      turnaroundValues.length > 0
        ? Math.round(
            turnaroundValues.reduce((sum, h) => sum + h, 0) / turnaroundValues.length
          )
        : 0;

    const pendingTailorCount = tailors.filter((t) => t.status === 'pending').length;

    return {
      garmentsKeptInUse,
      wasteSavedKg,
      avgRepairCost,
      avgTurnaroundHrs,
      totalCommission,
      completedCommission,
      completedCount: completedOrders.length,
      pendingTailorCount,
    };
  }, [orders, tailors]);

  const handleAdminSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (pinInput.trim() === ADMIN_DEMO_PIN) {
      setPinError('');
      setPinInput('');
      onAdminLogin();
    } else {
      setPinError('Incorrect Admin PIN. Check the demo hint below and try again.');
    }
  };

  const handleConfirmReset = () => {
    onResetDemoData();
    setConfirmingReset(false);
  };

  if (!isAdminLoggedIn) {
    return (
      <div className="auth-shell auth-shell-narrow">
        <div className="auth-header">
          <p className="eyebrow-label">Protected Pilot Controls · Ghatkopar East</p>
          <h1 className="dashboard-title">Admin Impact Login</h1>
          <p className="section-subtitle">
            Enter the Admin PIN to manage tailor approvals and view circular-economy impact metrics.
          </p>
        </div>

        <div className="auth-card">
          <form onSubmit={handleAdminSubmit} className="auth-form">
            <div className="field-group">
              <label htmlFor="admin-pin-input" className="field-label">
                Admin PIN / Password
              </label>
              <input
                id="admin-pin-input"
                type="password"
                required
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (pinError) setPinError('');
                }}
                placeholder="Enter Admin PIN"
                className="form-input font-mono-tabular"
              />
            </div>

            {pinError && (
              <p role="alert" className="field-error">
                {pinError}
              </p>
            )}

            <button type="submit" className="btn-primary btn-block">
              <Lock size={16} aria-hidden="true" />
              Unlock Admin Dashboard
            </button>
          </form>

          <p className="admin-pin-hint">
            Prototype demo PIN:{' '}
            <span className="font-mono-tabular" style={{ fontWeight: 600 }}>
              {ADMIN_DEMO_PIN}
            </span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-stack">
      <section className="dashboard-header">
        <div>
          <p className="eyebrow-label">
            Ghatkopar East Pilot Coordinator · Circular Economy Tracker
          </p>
          <h1 className="dashboard-title">Admin Impact Overview</h1>
          <p className="section-subtitle">
            Approve local tailors, monitor garments kept in use, and review all pilot orders.
          </p>
        </div>

        <div className="dashboard-header-actions">
          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="btn-secondary"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reset Demo Data
            </button>
          ) : (
            <div className="reset-confirm-bar">
              <span>Restore 2 default tailors &amp; sample orders?</span>
              <button type="button" onClick={handleConfirmReset} className="btn-primary btn-sm">
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="btn-secondary btn-sm"
              >
                Cancel
              </button>
            </div>
          )}

          <button type="button" onClick={onAdminLogout} className="btn-secondary">
            <LogOut size={15} aria-hidden="true" />
            Logout
          </button>
        </div>
      </section>

      {/* 1. TAILOR APPROVAL QUEUE */}
      <section aria-labelledby="tailor-approval-heading" className="section-block">
        <div className="section-header-row">
          <h2 id="tailor-approval-heading" className="section-title">
            Tailor Approval Queue
          </h2>
          <p className="section-meta-note">
            <span className="font-mono-tabular status-pending" style={{ fontWeight: 600 }}>
              {metrics.pendingTailorCount}
            </span>{' '}
            pending ·{' '}
            <span className="font-mono-tabular status-approved" style={{ fontWeight: 600 }}>
              {tailors.filter((t) => t.status === 'approved').length}
            </span>{' '}
            approved · {tailors.length} total registered
          </p>
        </div>

        <div className="data-table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tailor ID</th>
                  <th>Shop / Tailor Name</th>
                  <th>Ghatkopar Area</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedTailors.map((tailor) => {
                  const statusMeta = TAILOR_STATUS_META[tailor.status];
                  return (
                    <tr key={tailor.id}>
                      <td className="font-mono-tabular nowrap" style={{ fontWeight: 600 }}>
                        {tailor.id}
                      </td>
                      <td className="nowrap" style={{ fontWeight: 600 }}>
                        {tailor.name}
                      </td>
                      <td style={{ color: 'var(--ink-secondary)' }}>{tailor.area}</td>
                      <td className={statusMeta.className}>{statusMeta.label}</td>
                      <td className="text-right nowrap">
                        <div className="table-action-group">
                          <button
                            type="button"
                            disabled={tailor.status === 'approved'}
                            onClick={() => onUpdateTailorStatus(tailor.id, 'approved')}
                            className="btn-sage btn-sm"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={tailor.status === 'rejected'}
                            onClick={() => onUpdateTailorStatus(tailor.id, 'rejected')}
                            className="btn-danger-outline"
                          >
                            Reject / Revoke
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 2. CIRCULAR-ECONOMY PILOT KPI CARDS */}
      <section aria-label="Circular economy impact KPIs" className="kpi-grid">
        <div className="kpi-card">
          <p className="kpi-label">Total Garments Kept in Use</p>
          <p className="kpi-value kpi-value-sage">{metrics.garmentsKeptInUse}</p>
          <p className="kpi-sub">Across {metrics.completedCount} completed repair orders</p>
        </div>

        <div className="kpi-card">
          <p className="kpi-label">Estimated Textile Waste Saved</p>
          <p className="kpi-value kpi-value-sage">{metrics.wasteSavedKg.toFixed(1)} kg</p>
          <p className="kpi-sub">Calculated at ~0.4 kg per garment mended</p>
        </div>

        <div className="kpi-card">
          <p className="kpi-label">Average Repair Cost</p>
          <p className="kpi-value kpi-value-terracotta">{formatRupees(metrics.avgRepairCost)}</p>
          <p className="kpi-sub">Per garment across {orders.length} pilot orders</p>
        </div>

        <div className="kpi-card">
          <p className="kpi-label">Average Turnaround Time</p>
          <p className="kpi-value">
            {metrics.avgTurnaroundHrs > 0 ? `${metrics.avgTurnaroundHrs} hrs` : '—'}
          </p>
          <p className="kpi-sub">Mean completion time for delivered orders</p>
        </div>
      </section>

      {/* 3. COMPLETE ORDER LOG TABLE */}
      <section aria-labelledby="order-log-heading" className="section-block">
        <div className="section-header-row">
          <h2 id="order-log-heading" className="section-title">
            Complete Order Log
          </h2>
          <p className="section-meta-note font-mono-tabular">
            Platform Commission Earned (10%): {formatRupees(metrics.completedCommission)} realized ·{' '}
            {formatRupees(metrics.totalCommission)} total logged
          </p>
        </div>

        <div className="data-table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer &amp; Repair</th>
                  <th>Tailor</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Order Total</th>
                  <th className="text-right">Commission (10%)</th>
                  <th className="text-right">Turnaround</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const tailor = findTailorById(tailors, order.tailorId);
                  const { finalTotal, commission } = calculateOrderFinancials(order);
                  const statusMeta = ORDER_STATUS_META[order.status];

                  return (
                    <tr key={order.id}>
                      <td className="font-mono-tabular nowrap" style={{ fontWeight: 600 }}>
                        {order.id}
                      </td>
                      <td>
                        <p style={{ fontWeight: 600 }}>
                          {order.garmentType} — {order.serviceName}
                        </p>
                        <p className="field-helper">
                          {order.customerName}
                          {order.isBulk ? ' · 15% Bulk Discount' : ''}
                          {order.handoffMethod === 'pickup' ? ' · Pickup (+₹30)' : ' · Drop-off'}
                        </p>
                      </td>
                      <td className="nowrap" style={{ color: 'var(--ink-secondary)' }}>
                        {tailor ? `${tailor.name} (${tailor.id})` : order.tailorId}
                      </td>
                      <td className="font-mono-tabular text-right">{order.quantity}</td>
                      <td
                        className="font-mono-tabular text-right nowrap"
                        style={{ fontWeight: 600 }}
                      >
                        {formatRupees(finalTotal)}
                      </td>
                      <td
                        className="font-mono-tabular text-right nowrap status-approved"
                        style={{ fontWeight: 600 }}
                      >
                        {formatRupees(commission)}
                      </td>
                      <td
                        className="font-mono-tabular text-right nowrap"
                        style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}
                      >
                        {order.actualTurnaroundHrs ? `${order.actualTurnaroundHrs} hrs` : 'In progress'}
                      </td>
                      <td className={statusMeta.className}>{statusMeta.label}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
