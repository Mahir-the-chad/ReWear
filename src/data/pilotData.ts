import { GarmentType, RepairOrder, RepairService, Tailor } from '../types';

export const ORDERS_STORAGE_KEY = 'rewear_loop_ghatkopar_orders_v1';
export const TAILORS_STORAGE_KEY = 'rewear_loop_ghatkopar_tailors_v1';
export const ADMIN_DEMO_PIN = 'admin123';

export const PLATFORM_COMMISSION_RATE = 0.1;
export const PICKUP_DELIVERY_FEE = 30;
export const BULK_DISCOUNT_PERCENT = 15;
export const WASTE_SAVED_KG_PER_GARMENT = 0.4;

export const HERO_WORKBENCH_IMAGE =
  '/src/assets/images/hero_tailor_workbench_1797180581867.jpg';
export const DEMO_DAMAGE_JEANS_IMAGE =
  '/src/assets/images/damage_jeans_zip_1797180585040.jpg';
export const DEMO_REPAIRED_JEANS_IMAGE =
  '/src/assets/images/repaired_jeans_zip_1797180585814.jpg';
export const DEMO_DAMAGE_UNIFORM_IMAGE =
  '/src/assets/images/damage_uniform_seam_1797180586425.jpg';
export const DEMO_REPAIRED_KURTI_IMAGE =
  '/src/assets/images/repaired_kurti_hem_1797180585635.jpg';

export const GARMENT_TYPES: GarmentType[] = [
  'School Uniform',
  'Shirt/Top',
  'Trousers/Jeans',
  'Jacket/Hoodie',
  'Dress/Kurti',
];

export const TIME_SLOTS: string[] = [
  'Morning · 9:00 AM – 11:00 AM',
  'Afternoon · 2:00 PM – 5:00 PM',
  'Evening · 6:00 PM – 8:00 PM',
];

export const REPAIR_SERVICES: RepairService[] = [
  {
    id: 'button-hook',
    name: 'Button / Hook Replacement',
    price: 50,
    estHours: 24,
    shortNote: 'Matched thread & secure shank stitching',
  },
  {
    id: 'seam-tear',
    name: 'Minor Seam / Tear Stitching',
    price: 80,
    estHours: 24,
    shortNote: 'Clean overlock & concealed seam repair',
  },
  {
    id: 'hemming',
    name: 'Trouser / Kurti / Uniform Hemming',
    price: 100,
    estHours: 24,
    shortNote: 'Measured length adjustment & steam press',
  },
  {
    id: 'zip-replacement',
    name: 'Zip Replacement (Pants / Jacket / School Bag)',
    price: 120,
    estHours: 48,
    shortNote: 'Durable YKK-grade metal or coil zip swap',
  },
  {
    id: 'uniform-patch',
    name: 'School Uniform Patch & Reinforce',
    price: 90,
    estHours: 24,
    shortNote: 'Knee, elbow, or pocket reinforcement',
  },
];

export function getInitialDemoTailors(): Tailor[] {
  const created = new Date(Date.now() - 10 * 24 * 3_600_000).toISOString();
  return [
    {
      id: 'TLR-101',
      name: 'Vicky Tailor',
      area: 'MG Road, Rajawadi Colony, Ghatkopar East (near Haribhai Damodar Mithaiwala)',
      password: 'vicky123',
      status: 'approved',
      turnaroundLabel: 'Est. 24 hrs',
      createdAt: created,
    },
    {
      id: 'TLR-102',
      name: 'Concept Tailors (90 Feet Rd)',
      area: '90 Feet Road, Pant Nagar, Ghatkopar East (opp. Raymond Showroom)',
      password: 'concept123',
      status: 'approved',
      turnaroundLabel: 'Est. 24–48 hrs',
      createdAt: created,
    },
  ];
}

export function getInitialDemoOrders(): RepairOrder[] {
  const now = Date.now();
  const hour = 3_600_000;

  return [
    {
      id: 'RWL-1041',
      customerName: 'Aarav Shah (Universal School)',
      garmentType: 'School Uniform',
      serviceId: 'uniform-patch',
      serviceName: 'School Uniform Patch & Reinforce',
      unitPrice: 90,
      quantity: 1,
      isBulk: false,
      discountPercent: 0,
      handoffMethod: 'dropoff',
      handoffFee: 0,
      timeSlot: 'Morning · 9:00 AM – 11:00 AM',
      tailorId: 'TLR-101',
      status: 'ready',
      damagePhotoUrl: DEMO_DAMAGE_UNIFORM_IMAGE,
      proofPhotoUrl: DEMO_REPAIRED_KURTI_IMAGE,
      quoteAdjustment: 0,
      customerNotes: 'Reinforce side vent and pocket stitching on Universal School shirt.',
      createdAt: new Date(now - 46 * hour).toISOString(),
      completedAt: new Date(now - 24 * hour).toISOString(),
      actualTurnaroundHrs: 22,
    },
    {
      id: 'RWL-1042',
      customerName: 'Sneha Mehta',
      garmentType: 'Trousers/Jeans',
      serviceId: 'zip-replacement',
      serviceName: 'Zip Replacement (Pants / Jacket / School Bag)',
      unitPrice: 120,
      quantity: 1,
      isBulk: false,
      discountPercent: 0,
      handoffMethod: 'pickup',
      handoffFee: 30,
      timeSlot: 'Evening · 6:00 PM – 8:00 PM',
      tailorId: 'TLR-102',
      status: 'ready',
      damagePhotoUrl: DEMO_DAMAGE_JEANS_IMAGE,
      proofPhotoUrl: DEMO_REPAIRED_JEANS_IMAGE,
      quoteAdjustment: 0,
      customerNotes: 'Pickup near Tilak Road / Sindhu Wadi. Brass zip preferred.',
      createdAt: new Date(now - 54 * hour).toISOString(),
      completedAt: new Date(now - 28 * hour).toISOString(),
      actualTurnaroundHrs: 26,
    },
    {
      id: 'RWL-1043',
      customerName: 'Riya Deshmukh (Universal School)',
      garmentType: 'School Uniform',
      serviceId: 'seam-tear',
      serviceName: 'Minor Seam / Tear Stitching',
      unitPrice: 80,
      quantity: 1,
      isBulk: false,
      discountPercent: 0,
      handoffMethod: 'dropoff',
      handoffFee: 0,
      timeSlot: 'Afternoon · 2:00 PM – 5:00 PM',
      tailorId: 'TLR-101',
      status: 'pending',
      damagePhotoUrl: DEMO_DAMAGE_UNIFORM_IMAGE,
      quoteAdjustment: 0,
      customerNotes: 'Split side seam near hem on light-blue uniform shirt.',
      createdAt: new Date(now - 3 * hour).toISOString(),
    },
  ];
}

export function calculateOrderFinancials(order: RepairOrder) {
  const grossSubtotal = order.unitPrice * order.quantity;
  const discountAmount = order.isBulk
    ? Math.round((grossSubtotal * order.discountPercent) / 100)
    : 0;
  const finalTotal = Math.max(
    0,
    grossSubtotal - discountAmount + order.handoffFee + order.quoteAdjustment
  );
  const commission = Math.round(finalTotal * PLATFORM_COMMISSION_RATE);
  const tailorEarnings = finalTotal - commission;

  return {
    grossSubtotal,
    discountAmount,
    finalTotal,
    commission,
    tailorEarnings,
  };
}

export function findTailorById(tailors: Tailor[], tailorId: string): Tailor | undefined {
  return tailors.find((t) => t.id === tailorId);
}

export function formatTailorOptionLabel(tailor: Tailor): string {
  // Concise dropdown label while keeping neighborhood clarity
  if (tailor.id === 'TLR-101') {
    return `${tailor.name} — Rajawadi Colony, Ghatkopar East`;
  }
  if (tailor.id === 'TLR-102') {
    return `${tailor.name} — Pant Nagar, Ghatkopar East`;
  }
  return `${tailor.name} — ${tailor.area}`;
}

export function loadTailorsFromStorage(): Tailor[] {
  try {
    const raw = window.localStorage.getItem(TAILORS_STORAGE_KEY);
    if (!raw) {
      const initial = getInitialDemoTailors();
      saveTailorsToStorage(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as Tailor[];
    }
    const initial = getInitialDemoTailors();
    saveTailorsToStorage(initial);
    return initial;
  } catch {
    return getInitialDemoTailors();
  }
}

export function saveTailorsToStorage(tailors: Tailor[]): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(TAILORS_STORAGE_KEY, JSON.stringify(tailors));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to save tailor records in browser storage.',
    };
  }
}

export function loadOrdersFromStorage(): RepairOrder[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) {
      const initial = getInitialDemoOrders();
      saveOrdersToStorage(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as RepairOrder[];
    }
    const initial = getInitialDemoOrders();
    saveOrdersToStorage(initial);
    return initial;
  } catch {
    return getInitialDemoOrders();
  }
}

export function saveOrdersToStorage(orders: RepairOrder[]): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Browser storage is nearly full. Try uploading a smaller photo or resetting older demo entries.',
    };
  }
}

export function generateNextTailorId(tailors: Tailor[]): string {
  const maxNum = tailors.reduce((acc, item) => {
    const match = item.id.match(/TLR-(\d+)/i);
    if (!match) return acc;
    const n = Number.parseInt(match[1], 10);
    return Number.isNaN(n) ? acc : Math.max(acc, n);
  }, 100);
  return `TLR-${maxNum + 1}`;
}

export function generateNextOrderId(orders: RepairOrder[]): string {
  const maxNum = orders.reduce((acc, item) => {
    const match = item.id.match(/RWL-(\d+)/);
    if (!match) return acc;
    const n = Number.parseInt(match[1], 10);
    return Number.isNaN(n) ? acc : Math.max(acc, n);
  }, 1043);
  return `RWL-${maxNum + 1}`;
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}
