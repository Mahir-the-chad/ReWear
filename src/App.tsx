import { useEffect, useMemo, useState } from 'react';
import { AdminImpactView } from './components/AdminImpactView';
import { CustomerView } from './components/CustomerView';
import { Navbar } from './components/Navbar';
import { TailorView } from './components/TailorView';
import {
  generateNextOrderId,
  generateNextTailorId,
  getInitialDemoOrders,
  getInitialDemoTailors,
  loadOrdersFromStorage,
  loadTailorsFromStorage,
  saveOrdersToStorage,
  saveTailorsToStorage,
} from './data/pilotData';
import { AppRole, OrderStatus, RepairOrder, Tailor, TailorStatus } from './types';

export default function App() {
  const [activeRole, setActiveRole] = useState<AppRole>('customer');
  const [tailors, setTailors] = useState<Tailor[]>(() => loadTailorsFromStorage());
  const [orders, setOrders] = useState<RepairOrder[]>(() => loadOrdersFromStorage());
  const [loggedInTailorId, setLoggedInTailorId] = useState<string | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [storageWarning, setStorageWarning] = useState<string>('');

  useEffect(() => {
    const result = saveOrdersToStorage(orders);
    if (!result.ok && result.error) {
      setStorageWarning(result.error);
    } else if (storageWarning) {
      setStorageWarning('');
    }
  }, [orders, storageWarning]);

  useEffect(() => {
    const result = saveTailorsToStorage(tailors);
    if (!result.ok && result.error) {
      setStorageWarning(result.error);
    }
  }, [tailors]);

  const garmentsKeptInUse = useMemo(() => {
    return orders
      .filter((order) => order.status === 'ready')
      .reduce((sum, order) => sum + order.quantity, 0);
  }, [orders]);

  const handleCreateOrder = (
    draft: Omit<RepairOrder, 'id' | 'createdAt' | 'status'>
  ): RepairOrder => {
    const created: RepairOrder = {
      ...draft,
      id: generateNextOrderId(orders),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setOrders((prev) => [created, ...prev]);
    return created;
  };

  const handleRegisterTailor = (draft: {
    name: string;
    area: string;
    password: string;
  }): Tailor => {
    const newTailor: Tailor = {
      id: generateNextTailorId(tailors),
      name: draft.name,
      area: draft.area,
      password: draft.password,
      status: 'pending',
      turnaroundLabel: 'Est. 24–48 hrs',
      createdAt: new Date().toISOString(),
    };
    setTailors((prev) => [...prev, newTailor]);
    return newTailor;
  };

  const handleUpdateTailorStatus = (tailorId: string, nextStatus: TailorStatus) => {
    setTailors((prev) =>
      prev.map((tailor) =>
        tailor.id === tailorId ? { ...tailor, status: nextStatus } : tailor
      )
    );
    // If an active logged-in tailor gets rejected/revoked, log them out immediately
    if (nextStatus !== 'approved' && loggedInTailorId === tailorId) {
      setLoggedInTailorId(null);
    }
  };

  const handleUpdateStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus } : order
      )
    );
  };

  const handleAdjustQuote = (orderId: string, adjustment: number, note: string) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              quoteAdjustment: adjustment,
              quoteAdjustmentNote: note || undefined,
            }
          : order
      )
    );
  };

  const handleCompleteWithProof = (orderId: string, proofPhotoUrl: string) => {
    const completedTime = Date.now();
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const createdMs = new Date(order.createdAt).getTime();
        const elapsedHrs = Math.max(1, Math.round((completedTime - createdMs) / 3_600_000));
        return {
          ...order,
          status: 'ready',
          proofPhotoUrl,
          completedAt: new Date(completedTime).toISOString(),
          actualTurnaroundHrs: elapsedHrs,
        };
      })
    );
  };

  const handleResetDemoData = () => {
    const freshTailors = getInitialDemoTailors();
    const freshOrders = getInitialDemoOrders();
    setTailors(freshTailors);
    setOrders(freshOrders);
    saveTailorsToStorage(freshTailors);
    saveOrdersToStorage(freshOrders);
    setLoggedInTailorId(null);
    setStorageWarning('');
  };

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
    >
      <Navbar activeRole={activeRole} onRoleChange={setActiveRole} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        {storageWarning && (
          <div
            role="alert"
            className="mt-4 rounded-xl border px-4 py-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--amber-soft)',
              borderColor: 'var(--amber-text)',
              color: 'var(--amber-text)',
            }}
          >
            {storageWarning}
          </div>
        )}

        {activeRole === 'customer' && (
          <CustomerView
            orders={orders}
            tailors={tailors}
            garmentsKeptInUse={garmentsKeptInUse}
            onCreateOrder={handleCreateOrder}
          />
        )}

        {activeRole === 'tailor' && (
          <TailorView
            tailors={tailors}
            orders={orders}
            loggedInTailorId={loggedInTailorId}
            onLoginTailor={setLoggedInTailorId}
            onLogoutTailor={() => setLoggedInTailorId(null)}
            onRegisterTailor={handleRegisterTailor}
            onUpdateStatus={handleUpdateStatus}
            onAdjustQuote={handleAdjustQuote}
            onCompleteWithProof={handleCompleteWithProof}
          />
        )}

        {activeRole === 'admin' && (
          <AdminImpactView
            orders={orders}
            tailors={tailors}
            isAdminLoggedIn={isAdminLoggedIn}
            onAdminLogin={() => setIsAdminLoggedIn(true)}
            onAdminLogout={() => setIsAdminLoggedIn(false)}
            onUpdateTailorStatus={handleUpdateTailorStatus}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      <footer
        className="border-t py-6"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-canvas)',
        }}
      >
        <div
          className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 text-xs sm:flex-row sm:items-center sm:px-6"
          style={{ color: 'var(--ink-muted)' }}
        >
          <p className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
            ReWear Loop · The Universal School, Tilak Road / Sindhu Wadi, Ghatkopar East, Mumbai
            400077
          </p>
          <p>
            Active Approved Tailors: {tailors.filter((t) => t.status === 'approved').length}
          </p>
        </div>
      </footer>
    </div>
  );
}
