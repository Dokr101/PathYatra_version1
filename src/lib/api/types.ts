/** Response shapes shared by the API modules. Kept apart from the fetch layer. */

export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN'
export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'HIDDEN'
export type ActivityType = 'ACTIVITY' | 'ATTRACTION'
export type PlaceType = 'HOTEL' | 'RESTAURANT'
export type TravelInfoStatus = 'VERIFIED' | 'ESTIMATE' | 'GENERAL_GUIDANCE'

export interface ApiUser {
  id: string
  fullName: string
  email: string
  role: UserRole
  createdAt: string
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

/* ------------------------------------------------------------------ */
/* Admin panel                                                          */
/* ------------------------------------------------------------------ */

export interface AdminCategory {
  id: string
  name: string
  slug: string
  description: string | null
  sortOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count?: { destinations: number }
}

export interface AdminImage {
  id: string
  destinationId: string | null
  destination?: { id: string; name: string; slug: string } | null
  url: string
  publicId: string
  altText: string | null
  caption: string | null
  credit: string | null
  isCover: boolean
  sortOrder: number
  width: number | null
  height: number | null
  createdAt: string
}

export interface AdminDestination {
  id: string
  categoryId: string
  category: AdminCategory
  name: string
  slug: string
  province: string | null
  district: string | null
  shortDescription: string | null
  overview: string | null
  highlights: string | null
  localFood: string | null
  travelEssentials: string | null
  bestSeason: string | null
  recommendedDurationDays: number | null
  difficultyLevel: string
  costPerPersonPerDay: number | null
  latitude: number | null
  longitude: number | null
  imagePath: string | null
  status: ContentStatus
  createdAt: string
  updatedAt: string
  images: AdminImage[]
  _count: { itineraries: number; favorites: number; reviews: number }
}

export interface AdminActivity {
  id: string
  destinationId: string
  destination: { id: string; name: string; slug: string }
  name: string
  type: ActivityType
  description: string | null
  durationHours: number | null
  costEstimate: number | null
  costUpdatedAt: string | null
  difficulty: string | null
  bestSeason: string | null
  status: ContentStatus
  createdAt: string
  updatedAt: string
}

export interface AdminPlace {
  id: string
  destinationId: string
  destination: { id: string; name: string; slug: string }
  name: string
  type: PlaceType
  description: string | null
  address: string | null
  phone: string | null
  website: string | null
  priceRange: string | null
  amenities: string | null
  latitude: number | null
  longitude: number | null
  status: ContentStatus
  createdAt: string
  updatedAt: string
}

export interface TemplateStop {
  id?: string
  timeSlot: string | null
  title: string
  description: string | null
  estimatedCost: number | null
  sortOrder?: number
}

export interface TemplateDay {
  id?: string
  dayNumber: number
  title: string
  description: string | null
  stops: TemplateStop[]
}

export interface AdminTemplate {
  id: string
  destinationId: string | null
  destination: { id: string; name: string; slug: string } | null
  title: string
  slug: string
  summary: string | null
  difficulty: string | null
  durationDays: number
  estimatedCost: number | null
  status: ContentStatus
  createdAt: string
  updatedAt: string
  days: TemplateDay[]
}

export interface AdminTravelInfo {
  id: string
  destinationId: string
  destination: { id: string; name: string; slug: string }
  title: string
  category: string | null
  content: string
  sourceName: string | null
  sourceUrl: string | null
  lastVerifiedAt: string | null
  validFrom: string | null
  validUntil: string | null
  statusLabel: TravelInfoStatus
  status: ContentStatus
  createdAt: string
  updatedAt: string
}

export interface AdminReview {
  id: string
  rating: number
  comment: string | null
  travelDate: string | null
  status: ReviewStatus
  moderationNote: string | null
  moderatedAt: string | null
  createdAt: string
  user: { id: string; fullName: string; email: string }
  destination: { id: string; name: string; slug: string }
}

export interface AdminUser {
  id: string
  fullName: string
  email: string
  role: UserRole
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count: { itineraries: number; reviews: number; favorites: number }
}

export interface AdminAuditLog {
  id: string
  adminId: string
  action: string
  entityType: string
  entityId: string | null
  summary: string
  createdAt: string
  admin: { id: string; fullName: string; email: string }
}

export interface AdminDashboard {
  counts: {
    destinations: number
    publishedDestinations: number
    draftDestinations: number
    archivedDestinations: number
    users: number
    trips: number
    pendingReviews: number
    activities: number
    templates: number
    images: number
  }
  recentActivity: AdminAuditLog[]
  attention: {
    drafts: { id: string; name: string; updatedAt: string }[]
    pendingReviews: {
      id: string
      rating: number
      createdAt: string
      user: { fullName: string }
      destination: { name: string; slug: string }
    }[]
    missingCovers: { id: string; name: string; updatedAt: string }[]
  }
  generatedAt: string
}

export interface AdminAnalytics {
  range: { from: string; to: string }
  generatedAt: string
  destinationsByCategory: { id: string; name: string; count: number }[]
  reviewsByStatus: Record<ReviewStatus, number>
  usersOverTime: { date: string; count: number }[]
  tripsOverTime: { date: string; count: number }[]
  inRange: { destinationsCreated: number; reviewsSubmitted: number; tripsCreated: number }
  totals: { destinations: number; users: number; reviews: number; trips: number }
}

export interface AdminSettings {
  id: string
  siteName: string
  contactEmail: string | null
  contactPhone: string | null
  featuredDestinationIds: string[]
  featuredDestinations: { id: string; name: string; slug: string }[]
  updatedAt: string
}

/* ------------------------------------------------------------------ */
/* Traveller                                                            */
/* ------------------------------------------------------------------ */

export interface ApiItineraryStop {
  id: string
  timeSlot: string
  title: string
  description: string | null
  estimatedCost: number | null
  sortOrder: number
}

export interface ApiItineraryDay {
  id: string
  dayNumber: number
  dayDate: string | null
  notes: string | null
  stops: ApiItineraryStop[]
}

export interface ApiItinerary {
  id: string
  destinationId: string
  destination: {
    id: string
    name: string
    slug: string
    imagePath: string | null
    province: string | null
    district: string | null
  }
  title: string
  startingPoint: string | null
  startDate: string | null
  endDate: string | null
  numTravelers: number
  totalBudget: number | null
  status: 'DRAFT' | 'UPCOMING' | 'COMPLETED'
  clientPlan: string | null
  createdAt: string
  days: ApiItineraryDay[]
}

export interface ApiFavorite {
  id: string
  destinationId: string
  destination: {
    id: string
    name: string
    slug: string
    province: string | null
    district: string | null
  }
}

export interface ApiReview {
  id: string
  rating: number
  comment: string | null
  travelDate: string | null
  status: ReviewStatus
  createdAt: string
  user: { id: string; fullName: string }
}

/** A reverse-geocoded fix. A name is a convenience, never a requirement. */
export interface ResolvedPlace {
  label: string
  district: string
}
