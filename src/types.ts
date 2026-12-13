export type AppRole = 'customer' | 'tailor' | 'admin';

export type TailorStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'pending'
  | 'quote_accepted'
  | 'received'
  | 'stitching'
  | 'ready';

export type HandoffMethod = 'dropoff' | 'pickup';

export type GarmentType =
  | 'School Uniform'
  | 'Shirt/Top'
  | 'Trousers/Jeans'
  | 'Jacket/Hoodie'
  | 'Dress/Kurti';

export interface RepairService {
  id: string;
  name: string;
  price: number;
  estHours: number;
  shortNote: string;
}

export interface Tailor {
  id: string;
  name: string;
  area: string;
  password: string;
  status: TailorStatus;
  turnaroundLabel: string;
  createdAt: string;
}

export interface RepairOrder {
  id: string;
  customerName: string;
  garmentType: GarmentType;
  serviceId: string;
  serviceName: string;
  unitPrice: number;
  quantity: number;
  isBulk: boolean;
  discountPercent: number;
  handoffMethod: HandoffMethod;
  handoffFee: number;
  timeSlot: string;
  tailorId: string;
  status: OrderStatus;
  damagePhotoUrl: string;
  proofPhotoUrl?: string;
  quoteAdjustment: number;
  quoteAdjustmentNote?: string;
  customerNotes?: string;
  createdAt: string;
  completedAt?: string;
  actualTurnaroundHrs?: number;
}
