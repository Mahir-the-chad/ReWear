import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Upload,
  X,
} from 'lucide-react';
import {
  BULK_DISCOUNT_PERCENT,
  DEMO_DAMAGE_UNIFORM_IMAGE,
  GARMENT_TYPES,
  HERO_WORKBENCH_IMAGE,
  PICKUP_DELIVERY_FEE,
  REPAIR_SERVICES,
  TIME_SLOTS,
  calculateOrderFinancials,
  findTailorById,
  formatRupees,
  formatTailorOptionLabel,
} from '../data/pilotData';
import {
  GarmentType,
  HandoffMethod,
  OrderStatus,
  RepairOrder,
  Tailor,
} from '../types';
import { compressImageToDataUrl } from '../utils/imageCompression';
import { SafeImage } from './SafeImage';

interface CustomerViewProps {
  orders: RepairOrder[];
  tailors: Tailor[];
  garmentsKeptInUse: number;
  onCreateOrder: (newOrder: Omit<RepairOrder, 'id' | 'createdAt' | 'status'>) => RepairOrder;
}

const TRACKER_STAGES: { key: OrderStatus; label: string }[] = [
  { key: 'quote_accepted', label: 'Quote Accepted' },
  { key: 'received', label: 'Picked Up / Dropped Off' },
  { key: 'stitching', label: 'Stitching in Progress' },
  { key: 'ready', label: 'Ready / Delivered' },
];

function getStageIndex(status: OrderStatus): number {
  switch (status) {
    case 'pending':
      return -1;
    case 'quote_accepted':
      return 0;
    case 'received':
      return 1;
    case 'stitching':
      return 2;
    case 'ready':
      return 3;
  }
}

export function CustomerView({
  orders,
  tailors,
  garmentsKeptInUse,
  onCreateOrder,
}: CustomerViewProps) {
  const approvedTailors = useMemo(
    () => tailors.filter((t) => t.status === 'approved'),
    [tailors]
  );

  // Snap-to-Quote form state
  const [customerName, setCustomerName] = useState('');
  const [garmentType, setGarmentType] = useState<GarmentType>('School Uniform');
  const [serviceId, setServiceId] = useState<string>(REPAIR_SERVICES[4].id);
  const [tailorId, setTailorId] = useState<string>(approvedTailors[0]?.id ?? '');
  const [handoffMethod, setHandoffMethod] = useState<HandoffMethod>('dropoff');
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [customerNotes, setCustomerNotes] = useState('');
  const [damagePhotoUrl, setDamagePhotoUrl] = useState<string>('');
  const [photoError, setPhotoError] = useState<string>('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [confirmationOrder, setConfirmationOrder] = useState<RepairOrder | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bookingSectionRef = useRef<HTMLElement | null>(null);
  const trackerSectionRef = useRef<HTMLElement | null>(null);

  // Bulk School Uniform Request collapsible state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkSchoolName, setBulkSchoolName] = useState('');
  const [bulkServiceId, setBulkServiceId] = useState<string>('uniform-patch');
  const [bulkQuantity, setBulkQuantity] = useState<number>(10);
  const [bulkTailorId, setBulkTailorId] = useState<string>(approvedTailors[0]?.id ?? '');
  const [bulkHandoff, setBulkHandoff] = useState<HandoffMethod>('pickup');
  const [bulkTimeSlot, setBulkTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [bulkNotes, setBulkNotes] = useState('');
  const [bulkConfirmation, setBulkConfirmation] = useState<RepairOrder | null>(null);

  // Tracker filter & lightbox state
  const [trackerFilter, setTrackerFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);

  // Keep selected tailor IDs synced whenever approvedTailors changes (e.g. after Admin approves/revokes)
  useEffect(() => {
    if (!approvedTailors.some((t) => t.id === tailorId)) {
      setTailorId(approvedTailors[0]?.id ?? '');
    }
    if (!approvedTailors.some((t) => t.id === bulkTailorId)) {
      setBulkTailorId(approvedTailors[0]?.id ?? '');
    }
  }, [approvedTailors, tailorId, bulkTailorId]);

  const selectedService =
    REPAIR_SERVICES.find((s) => s.id === serviceId) ?? REPAIR_SERVICES[0];
  const selectedTailor = approvedTailors.find((t) => t.id === tailorId);
  const handoffFee = handoffMethod === 'pickup' ? PICKUP_DELIVERY_FEE : 0;
  const liveEstimateTotal = selectedService.price + handoffFee;

  // Bulk calculations
  const bulkService =
    REPAIR_SERVICES.find((s) => s.id === bulkServiceId) ?? REPAIR_SERVICES[4];
  const safeBulkQty = Math.max(5, Number.isFinite(bulkQuantity) ? bulkQuantity : 5);
  const bulkGross = bulkService.price * safeBulkQty;
  const bulkDiscountAmt = Math.round((bulkGross * BULK_DISCOUNT_PERCENT) / 100);
  const bulkHandoffFee = bulkHandoff === 'pickup' ? PICKUP_DELIVERY_FEE : 0;
  const bulkTotal = bulkGross - bulkDiscountAmt + bulkHandoffFee;

  const handleSelectMenuService = (id: string) => {
    setServiceId(id);
    if (id === 'uniform-patch') {
      setGarmentType('School Uniform');
    } else if (id === 'hemming') {
      setGarmentType('Dress/Kurti');
    } else if (id === 'zip-replacement') {
      setGarmentType('Trousers/Jeans');
    }
    bookingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setIsCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setDamagePhotoUrl(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Unable to process this image. Try another photo.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleClearPhoto = () => {
    setDamagePhotoUrl('');
    setPhotoError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmitSingleOrder = (event: React.FormEvent) => {
    event.preventDefault();
    if (!tailorId) return;

    const created = onCreateOrder({
      customerName: customerName.trim() || 'Ghatkopar Resident',
      garmentType,
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      unitPrice: selectedService.price,
      quantity: 1,
      isBulk: false,
      discountPercent: 0,
      handoffMethod,
      handoffFee,
      timeSlot,
      tailorId,
      damagePhotoUrl: damagePhotoUrl || DEMO_DAMAGE_UNIFORM_IMAGE,
      quoteAdjustment: 0,
      customerNotes: customerNotes.trim() || undefined,
    });

    setConfirmationOrder(created);
    setCustomerNotes('');
    handleClearPhoto();
  };

  const handleSubmitBulkOrder = (event: React.FormEvent) => {
    event.preventDefault();
    if (!bulkTailorId) return;

    const created = onCreateOrder({
      customerName: bulkSchoolName.trim() || 'Universal School Parent Group',
      garmentType: 'School Uniform',
      serviceId: bulkService.id,
      serviceName: bulkService.name,
      unitPrice: bulkService.price,
      quantity: safeBulkQty,
      isBulk: true,
      discountPercent: BULK_DISCOUNT_PERCENT,
      handoffMethod: bulkHandoff,
      handoffFee: bulkHandoffFee,
      timeSlot: bulkTimeSlot,
      tailorId: bulkTailorId,
      damagePhotoUrl: DEMO_DAMAGE_UNIFORM_IMAGE,
      quoteAdjustment: 0,
      customerNotes:
        bulkNotes.trim() ||
        `Bulk batch of ${safeBulkQty} uniforms near Tilak Rd / Sindhu Wadi (${BULK_DISCOUNT_PERCENT}% bulk discount applied).`,
    });

    setBulkConfirmation(created);
    setBulkSchoolName('');
    setBulkNotes('');
  };

  const filteredOrders = orders.filter((order) => {
    if (trackerFilter === 'active') return order.status !== 'ready';
    if (trackerFilter === 'completed') return order.status === 'ready';
    return true;
  });

  return (
    <div className="space-y-12 pb-16 sm:space-y-16">
      {/* 1. HERO & IMPACT STRIP */}
      <section aria-labelledby="hero-heading" className="pt-4 sm:pt-8">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-between gap-6 lg:col-span-7">
            <div className="space-y-4">
              <p className="text-sm font-medium" style={{ color: 'var(--sage)' }}>
                The Universal School · Tilak Road &amp; Sindhu Wadi, Ghatkopar East (400077)
              </p>
              <h1
                id="hero-heading"
                className="font-display text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.25rem]"
                style={{ color: 'var(--ink-primary)' }}
              >
                Repair, Don’t Replace — Ghatkopar East
              </h1>
              <p
                className="max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Book fixed-rate mending with vetted neighborhood tailors around Rajawadi Colony,
                Tilak Road, and 90 Feet Road—with before-and-after photo proof on every garment.
              </p>
            </div>

            {/* Live Impact Counter + Single Primary CTA */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div
                className="inline-flex items-baseline gap-3.5 rounded-xl border px-5 py-4"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <span
                  className="font-mono-tabular text-3xl font-semibold tracking-tight sm:text-4xl"
                  style={{ color: 'var(--sage)' }}
                >
                  {garmentsKeptInUse}
                </span>
                <div className="flex flex-col">
                  <span
                    className="text-sm font-semibold"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    Garments Kept in Use
                  </span>
                  <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    ~{(garmentsKeptInUse * 0.4).toFixed(1)} kg textile waste prevented
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  bookingSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
                }
                className="min-h-[48px] cursor-pointer whitespace-nowrap rounded-xl px-6 py-3 text-sm font-semibold text-white transition-colors duration-150"
                style={{ backgroundColor: 'var(--terracotta)' }}
              >
                Book a Repair
              </button>
            </div>
          </div>

          <div
            className="overflow-hidden rounded-2xl border lg:col-span-5"
            style={{
              borderColor: 'var(--border-hairline)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <SafeImage
              src={HERO_WORKBENCH_IMAGE}
              alt="Neighborhood tailor wooden workbench with folded denim trousers, sage cotton kurti, thread spools, and brass shears"
              className="aspect-[4/3] h-full w-full object-cover lg:aspect-auto"
              fallbackLabel="Ghatkopar Tailor Workbench"
            />
          </div>
        </div>
      </section>

      {/* 2. TRANSPARENT REPAIR MENU */}
      <section aria-labelledby="repair-menu-heading" className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2
              id="repair-menu-heading"
              className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
              style={{ color: 'var(--ink-primary)' }}
            >
              Transparent Repair Menu
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
              Fixed local rates in Indian Rupees. Tap any repair to pre-fill your booking.
            </p>
          </div>
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Self drop-off ₹0 · Pickup around Tilak Rd / Pant Nagar +₹30
          </p>
        </div>

        <div className="repair-menu-grid">
          {REPAIR_SERVICES.map((service) => {
            const isSelected = serviceId === service.id;
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => handleSelectMenuService(service.id)}
                className="flex min-h-[136px] cursor-pointer flex-col justify-between rounded-xl border p-5 text-left transition-all duration-150 hover:-translate-y-0.5"
                style={{
                  backgroundColor: isSelected ? 'var(--terracotta-soft)' : 'var(--bg-surface)',
                  borderColor: isSelected ? 'var(--terracotta)' : 'var(--border-hairline)',
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3
                      className="text-base font-semibold leading-snug"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {service.name}
                    </h3>
                    <span
                      className="font-mono-tabular shrink-0 text-lg font-semibold"
                      style={{ color: 'var(--terracotta)' }}
                    >
                      {formatRupees(service.price)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                    {service.shortNote}
                  </p>
                </div>

                <div
                  className="mt-4 flex items-center justify-between border-t pt-3 text-xs"
                  style={{
                    borderColor: isSelected ? 'rgba(173, 70, 43, 0.2)' : 'var(--border-hairline)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span className="font-mono-tabular">Est. {service.estHours} hrs</span>
                  <span
                    className="font-semibold"
                    style={{ color: isSelected ? 'var(--terracotta)' : 'var(--sage)' }}
                  >
                    {isSelected ? 'Selected' : 'Select repair →'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. SNAP-TO-QUOTE BOOKING FORM */}
      <section
        id="snap-to-quote"
        ref={bookingSectionRef}
        aria-labelledby="booking-heading"
        className="scroll-mt-20 space-y-5"
      >
        <div>
          <h2
            id="booking-heading"
            className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{ color: 'var(--ink-primary)' }}
          >
            Snap-to-Quote Booking
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            No login needed. Upload a quick damage photo, select an approved Ghatkopar tailor, and
            submit your request.
          </p>
        </div>

        {confirmationOrder && (
          <div
            role="status"
            className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:px-5"
            style={{
              backgroundColor: 'var(--sage-soft)',
              borderColor: 'var(--sage)',
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                style={{ backgroundColor: 'var(--sage)' }}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div className="text-sm">
                <p className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Order {confirmationOrder.id} sent to{' '}
                  {findTailorById(tailors, confirmationOrder.tailorId)?.name ?? 'Selected Tailor'}
                </p>
                <p style={{ color: 'var(--ink-secondary)' }}>
                  {confirmationOrder.garmentType} · {confirmationOrder.serviceName} · Estimated{' '}
                  <span className="font-mono-tabular font-semibold">
                    {formatRupees(calculateOrderFinancials(confirmationOrder).finalTotal)}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() =>
                  trackerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--sage)' }}
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => setConfirmationOrder(null)}
                aria-label="Dismiss confirmation"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmitSingleOrder}
          className="grid grid-cols-1 gap-6 rounded-2xl border p-5 sm:p-7 lg:grid-cols-12 lg:gap-8"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {/* Left column: core booking selections */}
          <div className="space-y-5 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="customer-name"
                  className="block text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Your Name
                </label>
                <input
                  id="customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Rohan Patel (Tilak Rd)"
                  className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="garment-type"
                  className="block text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Garment Type
                </label>
                <select
                  id="garment-type"
                  value={garmentType}
                  onChange={(e) => setGarmentType(e.target.value as GarmentType)}
                  className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {GARMENT_TYPES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="repair-issue"
                className="block text-sm font-medium"
                style={{ color: 'var(--ink-primary)' }}
              >
                Repair Issue (Fixed Rate)
              </label>
              <select
                id="repair-issue"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--ink-primary)',
                }}
              >
                {REPAIR_SERVICES.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} — {formatRupees(service.price)} (Est. {service.estHours} hrs)
                  </option>
                ))}
              </select>
            </div>

            {/* Dynamic Approved Tailor Selector Dropdown */}
            <div className="space-y-1.5">
              <label
                htmlFor="booking-tailor-select"
                className="block text-sm font-medium"
                style={{ color: 'var(--ink-primary)' }}
              >
                Select Approved Local Tailor ({approvedTailors.length} available)
              </label>
              {approvedTailors.length > 0 ? (
                <>
                  <select
                    id="booking-tailor-select"
                    value={tailorId}
                    onChange={(e) => setTailorId(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium"
                    style={{
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {approvedTailors.map((tailor) => (
                      <option key={tailor.id} value={tailor.id}>
                        {formatTailorOptionLabel(tailor)}
                      </option>
                    ))}
                  </select>
                  {selectedTailor && (
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {selectedTailor.area} · {selectedTailor.turnaroundLabel}
                    </p>
                  )}
                </>
              ) : (
                <p
                  className="rounded-lg border px-3.5 py-3 text-xs font-medium"
                  style={{
                    borderColor: 'var(--amber-text)',
                    backgroundColor: 'var(--amber-soft)',
                    color: 'var(--amber-text)',
                  }}
                >
                  No approved tailors are currently active. Approve a tailor in Admin Impact to
                  enable bookings.
                </p>
              )}
            </div>

            {/* Handoff Toggle + Time Slot */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <fieldset className="space-y-2">
                <legend
                  className="text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Handoff Method
                </legend>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setHandoffMethod('dropoff')}
                    aria-pressed={handoffMethod === 'dropoff'}
                    className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-left text-sm transition-colors"
                    style={{
                      borderColor:
                        handoffMethod === 'dropoff'
                          ? 'var(--terracotta)'
                          : 'var(--border-hairline)',
                      backgroundColor:
                        handoffMethod === 'dropoff'
                          ? 'var(--terracotta-soft)'
                          : 'var(--bg-canvas)',
                    }}
                  >
                    <span className="font-medium" style={{ color: 'var(--ink-primary)' }}>
                      Self Drop-off
                    </span>
                    <span
                      className="font-mono-tabular shrink-0 text-xs font-semibold"
                      style={{ color: 'var(--sage)' }}
                    >
                      ₹0
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHandoffMethod('pickup')}
                    aria-pressed={handoffMethod === 'pickup'}
                    className="flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-left text-sm transition-colors"
                    style={{
                      borderColor:
                        handoffMethod === 'pickup'
                          ? 'var(--terracotta)'
                          : 'var(--border-hairline)',
                      backgroundColor:
                        handoffMethod === 'pickup'
                          ? 'var(--terracotta-soft)'
                          : 'var(--bg-canvas)',
                    }}
                  >
                    <span className="text-xs font-medium leading-snug sm:text-sm" style={{ color: 'var(--ink-primary)' }}>
                      Neighborhood Pickup &amp; Delivery around Tilak Rd / Pant Nagar
                    </span>
                    <span
                      className="font-mono-tabular shrink-0 text-xs font-semibold"
                      style={{ color: 'var(--terracotta)' }}
                    >
                      +₹30
                    </span>
                  </button>
                </div>
              </fieldset>

              <div className="space-y-2">
                <label
                  htmlFor="time-slot"
                  className="block text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Preferred Time Slot
                </label>
                <select
                  id="time-slot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>

                <label
                  htmlFor="customer-notes"
                  className="block pt-1 text-xs font-medium"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Tailor Note (optional)
                </label>
                <input
                  id="customer-notes"
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Building landmark, hem length, thread color..."
                  className="min-h-[40px] w-full rounded-lg border px-3 py-2 text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right column: Damage Photo Upload + Live Price Summary */}
          <div
            className="flex flex-col justify-between gap-5 border-t pt-5 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="damage-photo-input"
                  className="text-sm font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Damage Photo
                </label>
                {damagePhotoUrl && (
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="cursor-pointer text-xs font-medium underline"
                    style={{ color: 'var(--terracotta)' }}
                  >
                    Remove photo
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="damage-photo-input"
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
              />

              {damagePhotoUrl ? (
                <div
                  className="overflow-hidden rounded-xl border"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <img
                    src={damagePhotoUrl}
                    alt="Uploaded garment damage preview"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isCompressing}
                  className="flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors hover:opacity-90"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-canvas)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <Camera
                    className="h-6 w-6"
                    style={{ color: 'var(--terracotta)' }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    {isCompressing ? 'Compressing photo...' : 'Upload photo of damaged area'}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Auto-compressed on device for safe mobile storage
                  </span>
                </button>
              )}

              {photoError && (
                <p className="text-xs font-medium" style={{ color: 'var(--terracotta)' }}>
                  {photoError}
                </p>
              )}
            </div>

            {/* Live Price Breakdown */}
            <div className="space-y-4">
              <div
                className="space-y-2 border-t pt-4 text-sm"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--ink-secondary)' }}>{selectedService.name}</span>
                  <span className="font-mono-tabular shrink-0 font-medium">
                    {formatRupees(selectedService.price)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    {handoffMethod === 'pickup'
                      ? 'Pickup & Delivery (Tilak Rd / Pant Nagar)'
                      : 'Self Drop-off'}
                  </span>
                  <span className="font-mono-tabular shrink-0 font-medium">
                    {handoffFee > 0 ? `+${formatRupees(handoffFee)}` : '₹0'}
                  </span>
                </div>
                <div
                  className="flex items-baseline justify-between border-t pt-2.5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <span className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Estimated Total
                  </span>
                  <span
                    className="font-mono-tabular text-2xl font-semibold"
                    style={{ color: 'var(--terracotta)' }}
                  >
                    {formatRupees(liveEstimateTotal)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isCompressing || !tailorId}
                className="min-h-[48px] w-full cursor-pointer rounded-xl px-5 py-3 text-sm font-semibold text-white transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50"
                style={{ backgroundColor: 'var(--terracotta)' }}
              >
                Submit Repair Request · {formatRupees(liveEstimateTotal)}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 4. BULK SCHOOL UNIFORM REQUEST (COLLAPSIBLE SECTION) */}
      <section aria-labelledby="bulk-uniform-heading">
        <div
          className="overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            id="bulk-uniform-heading"
            aria-expanded={bulkOpen}
            onClick={() => setBulkOpen((prev) => !prev)}
            className="flex min-h-[68px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left sm:px-6"
          >
            <div>
              <h2
                className="font-display text-xl font-semibold tracking-tight sm:text-2xl"
                style={{ color: 'var(--ink-primary)' }}
              >
                Bulk School Uniform Request
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
                For schools &amp; parent groups near Tilak Road / Sindhu Wadi (5+ uniforms) · 15%
                bulk discount
              </p>
            </div>
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
              style={{
                borderColor: 'var(--border-hairline)',
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--ink-primary)',
              }}
            >
              {bulkOpen ? (
                <ChevronUp className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
          </button>

          {bulkOpen && (
            <div
              className="border-t px-5 py-5 sm:px-6 sm:py-6"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {bulkConfirmation && (
                <div
                  role="status"
                  className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm"
                  style={{
                    backgroundColor: 'var(--sage-soft)',
                    borderColor: 'var(--sage)',
                  }}
                >
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      Bulk Batch {bulkConfirmation.id} submitted ({bulkConfirmation.quantity}{' '}
                      uniforms)
                    </p>
                    <p style={{ color: 'var(--ink-secondary)' }}>
                      Assigned to{' '}
                      {findTailorById(tailors, bulkConfirmation.tailorId)?.name ?? 'Selected Tailor'}{' '}
                      · Final batch quote{' '}
                      <span className="font-mono-tabular font-semibold">
                        {formatRupees(calculateOrderFinancials(bulkConfirmation).finalTotal)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBulkConfirmation(null)}
                    className="cursor-pointer text-xs font-semibold underline"
                    style={{ color: 'var(--sage)' }}
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <form
                onSubmit={handleSubmitBulkOrder}
                className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-8"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label
                      htmlFor="bulk-school-name"
                      className="block text-sm font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      School or Parent Group Name
                    </label>
                    <input
                      id="bulk-school-name"
                      type="text"
                      required
                      value={bulkSchoolName}
                      onChange={(e) => setBulkSchoolName(e.target.value)}
                      placeholder="e.g., The Universal School — Grade 6 Parents"
                      className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="bulk-service"
                      className="block text-sm font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      Uniform Repair Type
                    </label>
                    <select
                      id="bulk-service"
                      value={bulkServiceId}
                      onChange={(e) => setBulkServiceId(e.target.value)}
                      className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    >
                      {REPAIR_SERVICES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatRupees(s.price)}/pc)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="bulk-qty"
                      className="block text-sm font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      Number of Uniforms (min. 5)
                    </label>
                    <input
                      id="bulk-qty"
                      type="number"
                      min={5}
                      max={100}
                      value={bulkQuantity}
                      onChange={(e) => setBulkQuantity(Math.max(5, Number(e.target.value) || 5))}
                      className="font-mono-tabular min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="bulk-tailor"
                      className="block text-sm font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      Approved Local Tailor
                    </label>
                    <select
                      id="bulk-tailor"
                      value={bulkTailorId}
                      onChange={(e) => setBulkTailorId(e.target.value)}
                      disabled={approvedTailors.length === 0}
                      className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    >
                      {approvedTailors.map((t) => (
                        <option key={t.id} value={t.id}>
                          {formatTailorOptionLabel(t)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="bulk-handoff"
                      className="block text-sm font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      Handoff &amp; Slot
                    </label>
                    <div className="flex gap-2">
                      <select
                        id="bulk-handoff"
                        value={bulkHandoff}
                        onChange={(e) => setBulkHandoff(e.target.value as HandoffMethod)}
                        className="min-h-[44px] w-1/2 rounded-lg border px-2.5 py-2 text-xs sm:text-sm"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        <option value="dropoff">Drop-off (₹0)</option>
                        <option value="pickup">Pickup (+₹30)</option>
                      </select>
                      <select
                        aria-label="Bulk handoff time slot"
                        value={bulkTimeSlot}
                        onChange={(e) => setBulkTimeSlot(e.target.value)}
                        className="min-h-[44px] w-1/2 rounded-lg border px-2.5 py-2 text-xs sm:text-sm"
                        style={{
                          borderColor: 'var(--border-strong)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label
                      htmlFor="bulk-notes"
                      className="block text-sm font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      Batch Instructions (optional)
                    </label>
                    <input
                      id="bulk-notes"
                      type="text"
                      value={bulkNotes}
                      onChange={(e) => setBulkNotes(e.target.value)}
                      placeholder="e.g., Uniform trouser hems & reinforced pockets collected at Sindhu Wadi gate"
                      className="min-h-[44px] w-full rounded-lg border px-3.5 py-2.5 text-sm"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                  </div>
                </div>

                <div
                  className="flex flex-col justify-between gap-4 rounded-xl border p-4 lg:col-span-5"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="space-y-2.5 text-sm">
                    <p className="font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      Batch Estimate (15% Bulk Discount)
                    </p>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {safeBulkQty} × {formatRupees(bulkService.price)}
                      </span>
                      <span className="font-mono-tabular">{formatRupees(bulkGross)}</span>
                    </div>
                    <div className="flex justify-between" style={{ color: 'var(--sage)' }}>
                      <span>15% School Bulk Discount</span>
                      <span className="font-mono-tabular font-semibold">
                        −{formatRupees(bulkDiscountAmt)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span style={{ color: 'var(--ink-secondary)' }}>
                        {bulkHandoff === 'pickup' ? 'Tilak Rd / Pant Nagar Pickup' : 'Self Drop-off'}
                      </span>
                      <span className="font-mono-tabular">
                        {bulkHandoffFee > 0 ? `+${formatRupees(bulkHandoffFee)}` : '₹0'}
                      </span>
                    </div>
                    <div
                      className="flex items-baseline justify-between border-t pt-3"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <span className="font-semibold">Batch Total</span>
                      <span
                        className="font-mono-tabular text-2xl font-semibold"
                        style={{ color: 'var(--terracotta)' }}
                      >
                        {formatRupees(bulkTotal)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!bulkTailorId}
                    className="min-h-[46px] w-full cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ backgroundColor: 'var(--sage)' }}
                  >
                    Submit Batch of {safeBulkQty} Uniforms
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* 5. MY REPAIR TRACKER */}
      <section
        ref={trackerSectionRef}
        aria-labelledby="tracker-heading"
        className="scroll-mt-20 space-y-5"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2
              id="tracker-heading"
              className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
              style={{ color: 'var(--ink-primary)' }}
            >
              My Repair Tracker
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
              Live 4-stage progress with uploaded damage photos and finished-stitch proof.
            </p>
          </div>

          <div
            className="inline-flex rounded-lg border p-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {(
              [
                { id: 'all', label: `All (${orders.length})` },
                {
                  id: 'active',
                  label: `Active (${orders.filter((o) => o.status !== 'ready').length})`,
                },
                {
                  id: 'completed',
                  label: `Completed (${orders.filter((o) => o.status === 'ready').length})`,
                },
              ] as const
            ).map((tab) => {
              const active = trackerFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrackerFilter(tab.id)}
                  className="min-h-[36px] cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--ink-primary)',
                          boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                        }
                      : { color: 'var(--ink-secondary)' }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <p className="text-sm font-medium" style={{ color: 'var(--ink-secondary)' }}>
              No orders in this filter yet.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const tailor = findTailorById(tailors, order.tailorId);
              const tailorName = tailor?.name ?? order.tailorId;
              const { finalTotal, discountAmount } = calculateOrderFinancials(order);
              const stageIdx = getStageIndex(order.status);

              return (
                <article
                  key={order.id}
                  className="rounded-2xl border p-5 sm:p-6"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Left: Details & 4-stage visual progress bar */}
                    <div className="flex flex-col justify-between gap-5 lg:col-span-8">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3
                            className="text-base font-semibold sm:text-lg"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {order.garmentType} — {order.serviceName}
                            {order.isBulk ? ` (${order.quantity} pcs)` : ''}
                          </h3>
                          <span
                            className="font-mono-tabular text-lg font-semibold"
                            style={{ color: 'var(--terracotta)' }}
                          >
                            {formatRupees(finalTotal)}
                          </span>
                        </div>

                        <p
                          className="text-xs leading-relaxed sm:text-sm"
                          style={{ color: 'var(--ink-muted)' }}
                        >
                          <span
                            className="font-mono-tabular font-medium"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {order.id}
                          </span>
                          {' · '}
                          <span>{order.customerName}</span>
                          {' · '}
                          <span>{tailorName}</span>
                          {' · '}
                          <span>
                            {order.handoffMethod === 'pickup'
                              ? 'Pickup & Delivery (Tilak Rd / Pant Nagar)'
                              : 'Self Drop-off'}{' '}
                            ({order.timeSlot})
                          </span>
                        </p>

                        {order.isBulk && discountAmount > 0 && (
                          <p className="text-xs font-medium" style={{ color: 'var(--sage)' }}>
                            15% School Bulk Discount applied (−{formatRupees(discountAmount)})
                          </p>
                        )}

                        {order.quoteAdjustment !== 0 && (
                          <p className="text-xs font-medium" style={{ color: 'var(--amber-text)' }}>
                            Tailor quote adjustment:{' '}
                            <span className="font-mono-tabular">
                              {order.quoteAdjustment > 0 ? '+' : '−'}
                              {formatRupees(Math.abs(order.quoteAdjustment))}
                            </span>
                            {order.quoteAdjustmentNote ? ` · ${order.quoteAdjustmentNote}` : ''}
                          </p>
                        )}
                      </div>

                      {/* 4-Stage Visual Progress Bar */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                            {order.status === 'pending'
                              ? 'Pending tailor quote confirmation'
                              : order.status === 'ready'
                                ? 'Repair completed with photo proof'
                                : `Current stage: ${TRACKER_STAGES[stageIdx]?.label}`}
                          </span>
                          <span className="font-mono-tabular" style={{ color: 'var(--ink-muted)' }}>
                            {Math.max(0, stageIdx + 1)} / 4
                          </span>
                        </div>

                        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {TRACKER_STAGES.map((stage, idx) => {
                            const isReached = stageIdx >= idx;
                            const isCurrent = stageIdx === idx;
                            return (
                              <li key={stage.key} className="space-y-1.5">
                                <div
                                  className="h-2 w-full rounded-full transition-colors"
                                  style={{
                                    backgroundColor: isReached
                                      ? stage.key === 'ready'
                                        ? 'var(--sage)'
                                        : 'var(--terracotta)'
                                      : 'var(--bg-subtle)',
                                  }}
                                />
                                <p
                                  className="text-xs leading-tight"
                                  style={{
                                    color: isCurrent
                                      ? 'var(--ink-primary)'
                                      : isReached
                                        ? 'var(--ink-secondary)'
                                        : 'var(--ink-muted)',
                                    fontWeight: isCurrent || isReached ? 600 : 400,
                                  }}
                                >
                                  {stage.label}
                                </p>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    </div>

                    {/* Right: Before (Damage) & After (Proof) Photos */}
                    <div className="lg:col-span-4">
                      <div className="proof-pair-grid">
                        <div className="space-y-1.5">
                          <span
                            className="block text-xs font-medium"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            Damage Photo
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                src: order.damagePhotoUrl,
                                title: `${order.id} — Before Repair (${order.garmentType})`,
                              })
                            }
                            className="block w-full cursor-pointer overflow-hidden rounded-xl border transition-opacity hover:opacity-90"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <SafeImage
                              src={order.damagePhotoUrl}
                              alt={`Damage photo for ${order.garmentType} (${order.id})`}
                              className="aspect-[4/3] w-full object-cover"
                              fallbackLabel="Before photo"
                            />
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <span
                            className="block text-xs font-medium"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            Post-Repair Proof
                          </span>
                          {order.proofPhotoUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxImage({
                                  src: order.proofPhotoUrl!,
                                  title: `${order.id} — Finished Repair Proof (${tailorName})`,
                                })
                              }
                              className="block w-full cursor-pointer overflow-hidden rounded-xl border transition-opacity hover:opacity-90"
                              style={{ borderColor: 'var(--sage)' }}
                            >
                              <SafeImage
                                src={order.proofPhotoUrl}
                                alt={`Completed repair proof for ${order.garmentType} (${order.id})`}
                                className="aspect-[4/3] w-full object-cover"
                                fallbackLabel="After photo"
                              />
                            </button>
                          ) : (
                            <div
                              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-2 text-center"
                              style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: 'var(--bg-canvas)',
                                color: 'var(--ink-muted)',
                              }}
                            >
                              <Upload className="h-4 w-4 opacity-50" aria-hidden="true" />
                              <span className="text-[11px] leading-snug">
                                Added by tailor when ready
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Clean Photo Preview Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.title}
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <p className="truncate text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {lightboxImage.title}
              </p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close image preview"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-3">
              <SafeImage
                src={lightboxImage.src}
                alt={lightboxImage.title}
                className="max-h-[70vh] w-full rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
