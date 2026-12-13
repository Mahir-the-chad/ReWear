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

const ORDER_STATUS_TEXT: Record<OrderStatus, { label: string; color: string }> = {
  pending: { label: 'Pending Quote', color: 'var(--amber-text)' },
  quote_accepted: { label: 'Quote Accepted', color: 'var(--terracotta)' },
  received: { label: 'Picked Up / Received', color: 'var(--terracotta)' },
  stitching: { label: 'Stitching', color: 'var(--terracotta)' },
  ready: { label: 'Ready / Delivered', color: 'var(--sage)' },
};

const TAILOR_STATUS_TEXT: Record<TailorStatus, { label: string; color: string }> = {
  pending: { label: 'Pending Approval', color: 'var(--amber-text)' },
  approved: { label: 'Approved', color: 'var(--sage)' },
  rejected: { label: 'Rejected / Revoked', color: 'var(--terracotta)' },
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

  // PROTECTED ADMIN ACCESS GATE
  if (!isAdminLoggedIn) {
    return (
      <div className="mx-auto max-w-md space-y-6 pb-16 pt-8 sm:pt-12">
        <div className="space-y-1.5 text-center">
          <p className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
            Protected Pilot Controls · Ghatkopar East
          </p>
          <h1
            className="font-display text-3xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            Admin Impact Login
          </h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Enter the Admin PIN to manage tailor approvals and view circular-economy impact metrics.
          </p>
        </div>

        <div
          className="rounded-2xl border p-5 sm:p-7"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-pin-input"
                className="block text-sm font-medium"
                style={{ color: 'var(--ink-primary)' }}
              >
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
                className="font-mono-tabular min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              />
            </div>

            {pinError && (
              <p
                role="alert"
                className="text-xs font-medium"
                style={{ color: 'var(--terracotta)' }}
              >
                {pinError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
              style={{ backgroundColor: 'var(--terracotta)' }}
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Unlock Admin Dashboard
            </button>
          </form>

          <p
            className="mt-4 text-center text-xs"
            style={{ color: 'var(--ink-muted)' }}
          >
            Prototype demo PIN:{' '}
            <span className="font-mono-tabular font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              {ADMIN_DEMO_PIN}
            </span>
          </p>
        </div>
      </div>
    );
  }

  // AUTHENTICATED ADMIN DASHBOARD
  return (
    <div className="space-y-10 pb-16 pt-4 sm:pt-8">
      {/* Header + Reset Demo Data + Logout */}
      <section
        className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-end"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="space-y-1">
          <p className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
            Ghatkopar East Pilot Coordinator · Circular Economy Tracker
          </p>
          <h1
            className="font-display text-3xl font-semibold tracking-tight sm:text-4xl"
            style={{ color: 'var(--ink-primary)' }}
          >
            Admin Impact Overview
          </h1>
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
            Approve local tailors, monitor garments kept in use, and review all pilot orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--ink-primary)',
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Demo Data
            </button>
          ) : (
            <div
              className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2"
              style={{
                borderColor: 'var(--terracotta)',
                backgroundColor: 'var(--terracotta-soft)',
              }}
            >
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Restore 2 default tailors &amp; sample orders?
              </span>
              <button
                type="button"
                onClick={handleConfirmReset}
                className="min-h-[36px] cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--terracotta)' }}
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="min-h-[36px] cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onAdminLogout}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--ink-secondary)',
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </section>

      {/* 1. TAILOR APPROVAL QUEUE (TOP SECTION) */}
      <section aria-labelledby="tailor-approval-heading" className="space-y-4">
        <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
          <h2
            id="tailor-approval-heading"
            className="font-display text-2xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            Tailor Approval Queue
          </h2>
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            <span className="font-mono-tabular font-semibold" style={{ color: 'var(--amber-text)' }}>
              {metrics.pendingTailorCount}
            </span>{' '}
            pending ·{' '}
            <span className="font-mono-tabular font-semibold" style={{ color: 'var(--sage)' }}>
              {tailors.filter((t) => t.status === 'approved').length}
            </span>{' '}
            approved · {tailors.length} total registered
          </p>
        </div>

        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr
                  className="border-b text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <th className="px-4 py-3">Tailor ID</th>
                  <th className="px-4 py-3">Shop / Tailor Name</th>
                  <th className="px-4 py-3">Ghatkopar Area</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {sortedTailors.map((tailor) => {
                  const statusMeta = TAILOR_STATUS_TEXT[tailor.status];
                  return (
                    <tr
                      key={tailor.id}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <td
                        className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-xs font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {tailor.id}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3.5 font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {tailor.name}
                      </td>
                      <td className="px-4 py-3.5 text-xs sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
                        {tailor.area}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold"
                        style={{ color: statusMeta.color }}
                      >
                        {statusMeta.label}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={tailor.status === 'approved'}
                            onClick={() => onUpdateTailorStatus(tailor.id, 'approved')}
                            className="min-h-[36px] cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                            style={{ backgroundColor: 'var(--sage)' }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={tailor.status === 'rejected'}
                            onClick={() => onUpdateTailorStatus(tailor.id, 'rejected')}
                            className="min-h-[36px] cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                            style={{
                              borderColor: 'var(--terracotta)',
                              color: 'var(--terracotta)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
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
        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Total Garments Kept in Use
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--sage)' }}
          >
            {metrics.garmentsKeptInUse}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Across {metrics.completedCount} completed repair orders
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
            Estimated Textile Waste Saved
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--sage)' }}
          >
            {metrics.wasteSavedKg.toFixed(1)} kg
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Calculated at ~0.4 kg per garment mended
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
            Average Repair Cost
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--terracotta)' }}
          >
            {formatRupees(metrics.avgRepairCost)}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Per garment across {orders.length} pilot orders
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
            Average Turnaround Time
          </p>
          <p
            className="font-mono-tabular mt-2 text-3xl font-semibold"
            style={{ color: 'var(--ink-primary)' }}
          >
            {metrics.avgTurnaroundHrs > 0 ? `${metrics.avgTurnaroundHrs} hrs` : '—'}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-muted)' }}>
            Mean completion time for delivered orders
          </p>
        </div>
      </section>

      {/* 3. COMPLETE ORDER LOG TABLE */}
      <section aria-labelledby="order-log-heading" className="space-y-4">
        <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
          <h2
            id="order-log-heading"
            className="font-display text-2xl font-semibold tracking-tight"
            style={{ color: 'var(--ink-primary)' }}
          >
            Complete Order Log
          </h2>
          <p className="font-mono-tabular text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Platform Commission Earned (10%): {formatRupees(metrics.completedCommission)} realized ·{' '}
            {formatRupees(metrics.totalCommission)} total logged
          </p>
        </div>

        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr
                  className="border-b text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <th className="px-4 py-3">Order ID</th>
                  <th className="px-4 py-3">Customer &amp; Repair</th>
                  <th className="px-4 py-3">Tailor</th>
                  <th className="px-4 py-3 text-right">Qty</th>
                  <th className="px-4 py-3 text-right">Order Total</th>
                  <th className="px-4 py-3 text-right">Commission (10%)</th>
                  <th className="px-4 py-3 text-right">Turnaround</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const tailor = findTailorById(tailors, order.tailorId);
                  const { finalTotal, commission } = calculateOrderFinancials(order);
                  const statusMeta = ORDER_STATUS_TEXT[order.status];

                  return (
                    <tr
                      key={order.id}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <td
                        className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-xs font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {order.id}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium" style={{ color: 'var(--ink-primary)' }}>
                          {order.garmentType} — {order.serviceName}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {order.customerName}
                          {order.isBulk ? ' · 15% Bulk Discount' : ''}
                          {order.handoffMethod === 'pickup' ? ' · Pickup (+₹30)' : ' · Drop-off'}
                        </p>
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3.5 text-xs sm:text-sm"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        {tailor ? `${tailor.name} (${tailor.id})` : order.tailorId}
                      </td>
                      <td
                        className="font-mono-tabular px-4 py-3.5 text-right"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {order.quantity}
                      </td>
                      <td
                        className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-right font-semibold"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        {formatRupees(finalTotal)}
                      </td>
                      <td
                        className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-right font-medium"
                        style={{ color: 'var(--sage)' }}
                      >
                        {formatRupees(commission)}
                      </td>
                      <td
                        className="font-mono-tabular whitespace-nowrap px-4 py-3.5 text-right text-xs"
                        style={{ color: 'var(--ink-muted)' }}
                      >
                        {order.actualTurnaroundHrs ? `${order.actualTurnaroundHrs} hrs` : 'In progress'}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold"
                        style={{ color: statusMeta.color }}
                      >
                        {statusMeta.label}
                      </td>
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
