export type Role = 'Owner' | 'Receptionist' | 'Stylist'
export type Status = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'NoShow'
export interface Session { accessToken: string; expiresAt: string; name: string; role: Role; salonName: string; salonSlug: string; staffId: string | null }
export interface Service { id: string; name: string; description: string; categoryId: string; category: string; durationMinutes: number; price: number; active: boolean; imageUrl: string | null; returnIntervalDays?: number | null; preparationInstructions?: string | null }
export interface Hours { day: number; start: string; end: string; breakStart: string | null; breakEnd: string | null }
export interface Staff { id: string; name: string; title: string; color: string; active: boolean; membershipId: string | null; serviceIds: string[]; workingHours: Hours[] }
export interface BusinessHours { day: number; open: string; close: string }
export interface DatedSalonHours { date: string; open: string | null; close: string | null }
export interface Salon { name: string; slug: string; description: string; address: string; phone: string; email: string; logoUrl: string | null; timeZone: string; services: Service[]; staff: Staff[]; hours: BusinessHours[]; hoursAdjustments?: DatedSalonHours[]; waitlistEnabled?: boolean; autoConfirm?: boolean }
export interface Slot { start: string; staffId: string; staffName: string }
export interface Confirmation { reference: string; salonName: string; address: string; phone: string; serviceName: string; staffName: string; start: string; end: string; price: number; status: string; preparationInstructions?: string | null }
export interface Appointment { id: string; reference: string; customerName: string; mobile: string | null; serviceName: string; serviceId: string; staffId: string; staffName: string; staffColor: string; start: string; end: string; price: number | null; status: Status; hasSeries?: boolean; checkedInAt?: string | null; serviceStartedAt?: string | null }
export interface Customer { id: string; name: string; mobile: string; email: string | null; notes: string; consentAt: string; completedVisits: number; lastVisit: string | null; followUpOptOut: boolean }
export interface Dashboard { revenue: number; completedVisits: number; totalBookings: number; todayBookings: number; pendingToday: number; customerCount: number; trends: { date: string; revenue: number; visits: number }[]; popularServices: { id: string; name: string; visits: number; revenue: number }[]; statuses: { name: string; count: number }[]; staffPerformance: { id: string; name: string; visits: number; revenue: number }[] }
export interface Settings { name: string; slug: string; description: string; address: string; phone: string; email: string; logoUrl: string | null; timeZone: string; accentColor: string; hours: BusinessHours[] }
