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
    <div className="view-stack">
      {/* 1. HERO & IMPACT STRIP */}
      <section aria-labelledby="hero-heading">
        <div className="hero-grid">
          <div className="hero-copy-col">
            <div className="hero-text-group">
              <p className="eyebrow-label">
                The Universal School · Tilak Road &amp; Sindhu Wadi, Ghatkopar East (400077)
              </p>
              <h1 id="hero-heading" className="hero-headline">
                Repair, Don’t Replace — Ghatkopar East
              </h1>
              <p className="hero-lead">
                Book fixed-rate mending with vetted neighborhood tailors around Rajawadi Colony,
                Tilak Road, and 90 Feet Road—with before-and-after photo proof on every garment.
              </p>
            </div>

            <div className="hero-cta-row">
              <div className="impact-counter-box">
                <span className="impact-counter-value">{garmentsKeptInUse}</span>
                <div className="impact-counter-labels">
                  <span className="impact-counter-title">Garments Kept in Use</span>
                  <span className="impact-counter-sub">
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
                className="btn-primary"
              >
                Book a Repair
              </button>
            </div>
          </div>

          <div className="hero-media-frame">
            <SafeImage
              src={HERO_WORKBENCH_IMAGE}
              alt="Neighborhood tailor wooden workbench with folded denim trousers, sage cotton kurti, thread spools, and brass shears"
              className="hero-media-img"
              fallbackLabel="Ghatkopar Tailor Workbench"
            />
          </div>
        </div>
      </section>

      {/* 2. TRANSPARENT REPAIR MENU */}
      <section aria-labelledby="repair-menu-heading" className="section-block">
        <div className="section-header-row">
          <div>
            <h2 id="repair-menu-heading" className="section-title">
              Transparent Repair Menu
            </h2>
            <p className="section-subtitle">
              Fixed local rates in Indian Rupees. Tap any repair to pre-fill your booking.
            </p>
          </div>
          <p className="section-meta-note">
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
                className={isSelected ? 'repair-card is-selected' : 'repair-card'}
              >
                <div>
                  <div className="repair-card-top">
                    <h3 className="repair-card-title">{service.name}</h3>
                    <span className="repair-card-price">{formatRupees(service.price)}</span>
                  </div>
                  <p className="repair-card-desc">{service.shortNote}</p>
                </div>

                <div className="repair-card-footer">
                  <span className="font-mono-tabular">Est. {service.estHours} hrs</span>
                  <span className="repair-card-cta">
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
        className="section-block"
      >
        <div>
          <h2 id="booking-heading" className="section-title">
            Snap-to-Quote Booking
          </h2>
          <p className="section-subtitle">
            No login needed. Upload a quick damage photo, select an approved Ghatkopar tailor, and
            submit your request.
          </p>
        </div>

        {confirmationOrder && (
          <div role="status" className="alert-banner alert-banner-sage alert-banner-row">
            <div className="alert-row">
              <span className="alert-check-circle" aria-hidden="true">
                <Check size={14} strokeWidth={2.5} />
              </span>
              <div>
                <p style={{ fontWeight: 600 }}>
                  Order {confirmationOrder.id} sent to{' '}
                  {findTailorById(tailors, confirmationOrder.tailorId)?.name ?? 'Selected Tailor'}
                </p>
                <p style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {confirmationOrder.garmentType} · {confirmationOrder.serviceName} · Estimated{' '}
                  <span className="font-mono-tabular" style={{ fontWeight: 600 }}>
                    {formatRupees(calculateOrderFinancials(confirmationOrder).finalTotal)}
                  </span>
                </p>
              </div>
            </div>
            <div className="alert-actions">
              <button
                type="button"
                onClick={() =>
                  trackerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="btn-sage btn-sm"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={() => setConfirmationOrder(null)}
                aria-label="Dismiss confirmation"
                className="btn-icon"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmitSingleOrder} className="booking-form-card">
          <div className="form-col-main">
            <div className="form-two-col">
              <div className="field-group">
                <label htmlFor="customer-name" className="field-label">
                  Your Name
                </label>
                <input
                  id="customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g., Rohan Patel (Tilak Rd)"
                  className="form-input"
                />
              </div>

              <div className="field-group">
                <label htmlFor="garment-type" className="field-label">
                  Garment Type
                </label>
                <select
                  id="garment-type"
                  value={garmentType}
                  onChange={(e) => setGarmentType(e.target.value as GarmentType)}
                  className="form-select"
                >
                  {GARMENT_TYPES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="repair-issue" className="field-label">
                Repair Issue (Fixed Rate)
              </label>
              <select
                id="repair-issue"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="form-select"
              >
                {REPAIR_SERVICES.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name} — {formatRupees(service.price)} (Est. {service.estHours} hrs)
                  </option>
                ))}
              </select>
            </div>

            {/* Dynamic Approved Tailor Selector Dropdown */}
            <div className="field-group">
              <label htmlFor="booking-tailor-select" className="field-label">
                Select Approved Local Tailor ({approvedTailors.length} available)
              </label>
              {approvedTailors.length > 0 ? (
                <>
                  <select
                    id="booking-tailor-select"
                    value={tailorId}
                    onChange={(e) => setTailorId(e.target.value)}
                    className="form-select"
                  >
                    {approvedTailors.map((tailor) => (
                      <option key={tailor.id} value={tailor.id}>
                        {formatTailorOptionLabel(tailor)}
                      </option>
                    ))}
                  </select>
                  {selectedTailor && (
                    <p className="field-helper">
                      {selectedTailor.area} · {selectedTailor.turnaroundLabel}
                    </p>
                  )}
                </>
              ) : (
                <p className="alert-banner alert-banner-amber">
                  No approved tailors are currently active. Approve a tailor in Admin Impact to
                  enable bookings.
                </p>
              )}
            </div>

            {/* Handoff Toggle + Time Slot */}
            <div className="form-two-col">
              <fieldset className="field-group">
                <legend className="field-label" style={{ marginBottom: 6 }}>
                  Handoff Method
                </legend>
                <div className="handoff-options">
                  <button
                    type="button"
                    onClick={() => setHandoffMethod('dropoff')}
                    aria-pressed={handoffMethod === 'dropoff'}
                    className={
                      handoffMethod === 'dropoff' ? 'handoff-btn is-active' : 'handoff-btn'
                    }
                  >
                    <span>Self Drop-off</span>
                    <span className="handoff-price-free">₹0</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setHandoffMethod('pickup')}
                    aria-pressed={handoffMethod === 'pickup'}
                    className={
                      handoffMethod === 'pickup' ? 'handoff-btn is-active' : 'handoff-btn'
                    }
                  >
                    <span>Neighborhood Pickup &amp; Delivery around Tilak Rd / Pant Nagar</span>
                    <span className="handoff-price-fee">+₹30</span>
                  </button>
                </div>
              </fieldset>

              <div className="field-group">
                <label htmlFor="time-slot" className="field-label">
                  Preferred Time Slot
                </label>
                <select
                  id="time-slot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="form-select"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>

                <label
                  htmlFor="customer-notes"
                  className="field-label-sub"
                  style={{ marginTop: 8 }}
                >
                  Tailor Note (optional)
                </label>
                <input
                  id="customer-notes"
                  type="text"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Building landmark, hem length, thread color..."
                  className="form-input"
                />
              </div>
            </div>
          </div>

          {/* Right column: Damage Photo Upload + Live Price Summary */}
          <div className="form-col-side">
            <div className="field-group">
              <div className="upload-header">
                <label htmlFor="damage-photo-input" className="field-label">
                  Damage Photo
                </label>
                {damagePhotoUrl && (
                  <button
                    type="button"
                    onClick={handleClearPhoto}
                    className="btn-link btn-link-terracotta"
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
                <div className="photo-preview-frame">
                  <img
                    src={damagePhotoUrl}
                    alt="Uploaded garment damage preview"
                    className="photo-preview-img"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isCompressing}
                  className="upload-dropzone"
                >
                  <Camera size={24} color="#b85032" aria-hidden="true" />
                  <span className="upload-dropzone-title">
                    {isCompressing ? 'Compressing photo...' : 'Upload photo of damaged area'}
                  </span>
                  <span className="upload-dropzone-sub">
                    Auto-compressed on device for safe mobile storage
                  </span>
                </button>
              )}

              {photoError && <p className="field-error">{photoError}</p>}
            </div>

            <div className="field-group" style={{ gap: 16 }}>
              <div className="price-summary-box">
                <div className="price-row">
                  <span>{selectedService.name}</span>
                  <span className="font-mono-tabular" style={{ fontWeight: 600 }}>
                    {formatRupees(selectedService.price)}
                  </span>
                </div>
                <div className="price-row">
                  <span>
                    {handoffMethod === 'pickup'
                      ? 'Pickup & Delivery (Tilak Rd / Pant Nagar)'
                      : 'Self Drop-off'}
                  </span>
                  <span className="font-mono-tabular" style={{ fontWeight: 600 }}>
                    {handoffFee > 0 ? `+${formatRupees(handoffFee)}` : '₹0'}
                  </span>
                </div>
                <div className="price-row-total">
                  <span>Estimated Total</span>
                  <span className="price-total-amount">{formatRupees(liveEstimateTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isCompressing || !tailorId}
                className="btn-primary btn-block"
              >
                Submit Repair Request · {formatRupees(liveEstimateTotal)}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 4. BULK SCHOOL UNIFORM REQUEST (COLLAPSIBLE SECTION) */}
      <section aria-labelledby="bulk-uniform-heading">
        <div className="collapsible-card">
          <button
            type="button"
            id="bulk-uniform-heading"
            aria-expanded={bulkOpen}
            onClick={() => setBulkOpen((prev) => !prev)}
            className="collapsible-trigger"
          >
            <div>
              <h2 className="section-title" style={{ fontSize: '1.35rem' }}>
                Bulk School Uniform Request
              </h2>
              <p className="section-subtitle">
                For schools &amp; parent groups near Tilak Road / Sindhu Wadi (5+ uniforms) · 15%
                bulk discount
              </p>
            </div>
            <span className="collapsible-chevron" aria-hidden="true">
              {bulkOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </span>
          </button>

          {bulkOpen && (
            <div className="collapsible-body">
              {bulkConfirmation && (
                <div
                  role="status"
                  className="alert-banner alert-banner-sage alert-banner-row"
                  style={{ marginBottom: 20 }}
                >
                  <div>
                    <p style={{ fontWeight: 600 }}>
                      Bulk Batch {bulkConfirmation.id} submitted ({bulkConfirmation.quantity}{' '}
                      uniforms)
                    </p>
                    <p style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>
                      Assigned to{' '}
                      {findTailorById(tailors, bulkConfirmation.tailorId)?.name ?? 'Selected Tailor'}{' '}
                      · Final batch quote{' '}
                      <span className="font-mono-tabular" style={{ fontWeight: 600 }}>
                        {formatRupees(calculateOrderFinancials(bulkConfirmation).finalTotal)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBulkConfirmation(null)}
                    className="btn-link btn-link-sage"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmitBulkOrder} className="bulk-form-grid">
                <div className="bulk-fields-grid">
                  <div className="field-group bulk-span-2">
                    <label htmlFor="bulk-school-name" className="field-label">
                      School or Parent Group Name
                    </label>
                    <input
                      id="bulk-school-name"
                      type="text"
                      required
                      value={bulkSchoolName}
                      onChange={(e) => setBulkSchoolName(e.target.value)}
                      placeholder="e.g., The Universal School — Grade 6 Parents"
                      className="form-input"
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="bulk-service" className="field-label">
                      Uniform Repair Type
                    </label>
                    <select
                      id="bulk-service"
                      value={bulkServiceId}
                      onChange={(e) => setBulkServiceId(e.target.value)}
                      className="form-select"
                    >
                      {REPAIR_SERVICES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatRupees(s.price)}/pc)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="bulk-qty" className="field-label">
                      Number of Uniforms (min. 5)
                    </label>
                    <input
                      id="bulk-qty"
                      type="number"
                      min={5}
                      max={100}
                      value={bulkQuantity}
                      onChange={(e) => setBulkQuantity(Math.max(5, Number(e.target.value) || 5))}
                      className="form-input font-mono-tabular"
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="bulk-tailor" className="field-label">
                      Approved Local Tailor
                    </label>
                    <select
                      id="bulk-tailor"
                      value={bulkTailorId}
                      onChange={(e) => setBulkTailorId(e.target.value)}
                      disabled={approvedTailors.length === 0}
                      className="form-select"
                    >
                      {approvedTailors.map((t) => (
                        <option key={t.id} value={t.id}>
                          {formatTailorOptionLabel(t)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-group">
                    <label htmlFor="bulk-handoff" className="field-label">
                      Handoff &amp; Slot
                    </label>
                    <div className="inline-select-pair">
                      <select
                        id="bulk-handoff"
                        value={bulkHandoff}
                        onChange={(e) => setBulkHandoff(e.target.value as HandoffMethod)}
                        className="form-select"
                      >
                        <option value="dropoff">Drop-off (₹0)</option>
                        <option value="pickup">Pickup (+₹30)</option>
                      </select>
                      <select
                        aria-label="Bulk handoff time slot"
                        value={bulkTimeSlot}
                        onChange={(e) => setBulkTimeSlot(e.target.value)}
                        className="form-select"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="field-group bulk-span-2">
                    <label htmlFor="bulk-notes" className="field-label">
                      Batch Instructions (optional)
                    </label>
                    <input
                      id="bulk-notes"
                      type="text"
                      value={bulkNotes}
                      onChange={(e) => setBulkNotes(e.target.value)}
                      placeholder="e.g., Uniform trouser hems & reinforced pockets collected at Sindhu Wadi gate"
                      className="form-input"
                    />
                  </div>
                </div>

                <div className="bulk-summary-panel">
                  <div className="price-summary-box" style={{ borderTop: 'none', paddingTop: 0 }}>
                    <p style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                      Batch Estimate (15% Bulk Discount)
                    </p>
                    <div className="price-row">
                      <span>
                        {safeBulkQty} × {formatRupees(bulkService.price)}
                      </span>
                      <span className="font-mono-tabular">{formatRupees(bulkGross)}</span>
                    </div>
                    <div className="price-row price-row-discount">
                      <span>15% School Bulk Discount</span>
                      <span className="font-mono-tabular">−{formatRupees(bulkDiscountAmt)}</span>
                    </div>
                    <div className="price-row">
                      <span>
                        {bulkHandoff === 'pickup' ? 'Tilak Rd / Pant Nagar Pickup' : 'Self Drop-off'}
                      </span>
                      <span className="font-mono-tabular">
                        {bulkHandoffFee > 0 ? `+${formatRupees(bulkHandoffFee)}` : '₹0'}
                      </span>
                    </div>
                    <div className="price-row-total">
                      <span>Batch Total</span>
                      <span className="price-total-amount">{formatRupees(bulkTotal)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!bulkTailorId}
                    className="btn-sage btn-block"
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
        className="section-block"
      >
        <div className="section-header-row">
          <div>
            <h2 id="tracker-heading" className="section-title">
              My Repair Tracker
            </h2>
            <p className="section-subtitle">
              Live 4-stage progress with uploaded damage photos and finished-stitch proof.
            </p>
          </div>

          <div className="segmented-bar">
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
                  className={active ? 'segmented-tab is-active' : 'segmented-tab'}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="empty-state-box">No orders in this filter yet.</div>
        ) : (
          <div className="cards-stack">
            {filteredOrders.map((order) => {
              const tailor = findTailorById(tailors, order.tailorId);
              const tailorName = tailor?.name ?? order.tailorId;
              const { finalTotal, discountAmount } = calculateOrderFinancials(order);
              const stageIdx = getStageIndex(order.status);

              return (
                <article key={order.id} className="order-card">
                  <div className="order-card-grid">
                    <div className="order-details-col">
                      <div>
                        <div className="order-head-row">
                          <h3 className="order-title">
                            {order.garmentType} — {order.serviceName}
                            {order.isBulk ? ` (${order.quantity} pcs)` : ''}
                          </h3>
                          <span className="order-price">{formatRupees(finalTotal)}</span>
                        </div>

                        <p className="order-meta-line">
                          <span className="order-meta-id">{order.id}</span>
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
                          <p className="order-note-sage">
                            15% School Bulk Discount applied (−{formatRupees(discountAmount)})
                          </p>
                        )}

                        {order.quoteAdjustment !== 0 && (
                          <p className="order-note-amber">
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
                      <div className="stage-tracker">
                        <div className="stage-tracker-header">
                          <span className="stage-status-label">
                            {order.status === 'pending'
                              ? 'Pending tailor quote confirmation'
                              : order.status === 'ready'
                                ? 'Repair completed with photo proof'
                                : `Current stage: ${TRACKER_STAGES[stageIdx]?.label}`}
                          </span>
                          <span
                            className="font-mono-tabular"
                            style={{ color: 'var(--ink-muted)' }}
                          >
                            {Math.max(0, stageIdx + 1)} / 4
                          </span>
                        </div>

                        <ol className="stage-list">
                          {TRACKER_STAGES.map((stage, idx) => {
                            const isReached = stageIdx >= idx;
                            const isCurrent = stageIdx === idx;
                            const barClass = isReached
                              ? stage.key === 'ready'
                                ? 'stage-bar is-complete'
                                : 'stage-bar is-reached'
                              : 'stage-bar';
                            const labelClass = isCurrent
                              ? 'stage-label is-current'
                              : isReached
                                ? 'stage-label is-reached'
                                : 'stage-label';

                            return (
                              <li key={stage.key} className="stage-item">
                                <div className={barClass} />
                                <p className={labelClass}>{stage.label}</p>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    </div>

                    {/* Before & After Photos */}
                    <div className="proof-pair-grid">
                      <div className="proof-slot">
                        <span className="proof-slot-label">Damage Photo</span>
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: order.damagePhotoUrl,
                              title: `${order.id} — Before Repair (${order.garmentType})`,
                            })
                          }
                          className="proof-thumb-btn"
                        >
                          <SafeImage
                            src={order.damagePhotoUrl}
                            alt={`Damage photo for ${order.garmentType} (${order.id})`}
                            className="photo-preview-img"
                            fallbackLabel="Before photo"
                          />
                        </button>
                      </div>

                      <div className="proof-slot">
                        <span className="proof-slot-label">Post-Repair Proof</span>
                        {order.proofPhotoUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage({
                                src: order.proofPhotoUrl!,
                                title: `${order.id} — Finished Repair Proof (${tailorName})`,
                              })
                            }
                            className="proof-thumb-btn proof-thumb-btn-sage"
                          >
                            <SafeImage
                              src={order.proofPhotoUrl}
                              alt={`Completed repair proof for ${order.garmentType} (${order.id})`}
                              className="photo-preview-img"
                              fallbackLabel="After photo"
                            />
                          </button>
                        ) : (
                          <div className="proof-empty-slot">
                            <Upload size={16} aria-hidden="true" />
                            <span>Added by tailor when ready</span>
                          </div>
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

      {/* Photo Preview Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.title}
          onClick={() => setLightboxImage(null)}
          className="modal-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-dialog modal-dialog-wide"
          >
            <div className="modal-header">
              <p style={{ fontWeight: 600, fontSize: '0.92rem' }}>{lightboxImage.title}</p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close image preview"
                className="btn-icon"
              >
                <X size={18} />
              </button>
            </div>
            <SafeImage
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="lightbox-img"
            />
          </div>
        </div>
      )}
    </div>
  );
}
