import {
  pgTable,
  text,
  varchar,
  boolean,
  integer,
  doublePrecision,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
  serial,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ════════════════════════════════════════════════════════
// Enums (PostgreSQL native enums)
// ════════════════════════════════════════════════════════
export const userRoleEnum = pgEnum('user_role', ['CUSTOMER', 'PROVIDER', 'ADMIN', 'SUPER_ADMIN']);
export const approvalStatusEnum = pgEnum('approval_status', ['NONE', 'PENDING_VERIFY', 'FLAGGED', 'APPROVED', 'REJECTED', 'HELD']);
export const bookingStatusEnum = pgEnum('booking_status', ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'EXTENDING', 'TIME_ENDED', 'CASH_VERIFY', 'COMPLETED', 'CANCELLED']);
export const callStatusEnum = pgEnum('call_status', ['INITIATED', 'RINGING', 'ANSWERED', 'MISSED', 'REJECTED', 'ENDED']);
export const callTypeEnum = pgEnum('call_type', ['AUDIO', 'VIDEO']);
export const categoryRequestStatusEnum = pgEnum('category_request_status', ['PENDING', 'APPROVED', 'REJECTED']);
export const devicePlatformEnum = pgEnum('device_platform', ['android', 'ios', 'web']);
export const ledgerDirectionEnum = pgEnum('ledger_direction', ['CREDIT', 'DEBIT']);
export const ledgerCategoryEnum = pgEnum('ledger_category', ['ESCROW_HOLD', 'ESCROW_RELEASE', 'REFUND', 'WALLET_APPLY', 'PROVIDER_PAYOUT', 'PLATFORM_FEE', 'VOUCHER_CREDIT']);
export const messageTypeEnum = pgEnum('message_type', ['TEXT', 'IMAGE', 'SYSTEM']);
export const notificationTypeEnum = pgEnum('notification_type', [
  'BOOKING_CREATED', 'BOOKING_CONFIRMED', 'BOOKING_CANCELLED', 'BOOKING_STARTED',
  'BOOKING_COMPLETED', 'BOOKING_TIME_ENDED', 'BOOKING_EXTENSION_REQUESTED',
  'BOOKING_EXTENSION_APPROVED', 'BOOKING_EXTENSION_REJECTED', 'BOOKING_CASH_RECEIVED',
  'BOOKING_CASH_CONFIRMED', 'PAYMENT_SUCCESS', 'PAYMENT_FAILED', 'CHAT_NEW_MESSAGE',
  'CALL_INCOMING', 'CALL_MISSED', 'VOUCHER_RECEIVED', 'VOUCHER_APPLIED',
  'PROVIDER_APPROVED', 'PROVIDER_REJECTED', 'PROVIDER_KYC_SUBMITTED',
]);
export const paymentGatewayEnum = pgEnum('payment_gateway', ['SSLCOMMERZ', 'BKASH']);
export const paymentMethodEnum = pgEnum('payment_method', ['CASH', 'BKASH', 'BANK_TRANSFER']);
export const paymentStatusEnum = pgEnum('payment_status', ['INITIATED', 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED']);
export const paymentTypeEnum = pgEnum('payment_type', ['ADVANCE', 'EXTENSION']);
export const serviceAreaModeEnum = pgEnum('service_area_mode', ['RADIUS', 'CITY']);
export const voucherStatusEnum = pgEnum('voucher_status', ['ACTIVE', 'USED', 'EXPIRED']);
export const wagesTypeEnum = pgEnum('wages_type', ['PER_HOUR', 'PER_DAY', 'FIXED_PRICE']);
export const extensionStatusEnum = pgEnum('extension_status', ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED']);
export const addressLabelEnum = pgEnum('address_label', ['home', 'office', 'other']);

// ════════════════════════════════════════════════════════
// Users
// ════════════════════════════════════════════════════════
export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    mobile: varchar('mobile', { length: 20 }).notNull(),
    role: userRoleEnum('role').default('CUSTOMER').notNull(),
    fullName: varchar('full_name', { length: 100 }).default(''),
    avatarUrl: text('avatar_url').default(''),
    isActive: boolean('is_active').default(true).notNull(),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    fcmToken: text('fcm_token').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('users_mobile_role_idx').on(table.mobile, table.role),
    index('users_role_idx').on(table.role),
    index('users_is_active_idx').on(table.isActive),
  ],
);

// ════════════════════════════════════════════════════════
// OTP Tokens
// ════════════════════════════════════════════════════════
export const otpTokens = pgTable(
  'otp_tokens',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    mobile: varchar('mobile', { length: 20 }).notNull(),
    otp: varchar('otp', { length: 10 }).notNull(),
    role: userRoleEnum('role').default('CUSTOMER'),
    attempts: integer('attempts').default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('otp_tokens_mobile_idx').on(table.mobile),
  ],
);

// ════════════════════════════════════════════════════════
// Refresh Tokens
// ════════════════════════════════════════════════════════
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    token: text('token').notNull().unique(),
    deviceInfo: text('device_info').default(''),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('refresh_tokens_user_id_idx').on(table.userId),
  ],
);

// ════════════════════════════════════════════════════════
// Customers
// ════════════════════════════════════════════════════════
export const customers = pgTable(
  'customers',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
    email: varchar('email', { length: 255 }).default(''),
    pushNotificationEnabled: boolean('push_notification_enabled').default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
);

// ════════════════════════════════════════════════════════
// Addresses
// ════════════════════════════════════════════════════════
export const addresses = pgTable(
  'addresses',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    label: addressLabelEnum('label').default('home'),
    address: text('address').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    instructions: varchar('instructions', { length: 300 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('addresses_user_id_idx').on(table.userId),
  ],
);

// ════════════════════════════════════════════════════════
// Provider Profiles
// ════════════════════════════════════════════════════════
export const providerProfiles = pgTable(
  'provider_profiles',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
    sohojogiId: varchar('sohojogi_id', { length: 20 }).unique(),
    fullName: varchar('full_name', { length: 100 }).default(''),
    email: varchar('email', { length: 255 }).default(''),
    // Service area
    serviceAreaMode: serviceAreaModeEnum('service_area_mode').default('RADIUS'),
    serviceAreaLongitude: doublePrecision('service_area_longitude'),
    serviceAreaLatitude: doublePrecision('service_area_latitude'),
    serviceAreaRadiusKm: doublePrecision('service_area_radius_km').default(20),
    serviceAreaDisplayAddress: text('service_area_display_address').default(''),
    address: text('address').default(''),
    bio: varchar('bio', { length: 500 }).default(''),
    hourlyRateDefault: doublePrecision('hourly_rate_default').default(0),
    isAvailable: boolean('is_available').default(false),
    approvalStatus: approvalStatusEnum('approval_status').default('NONE'),
    riskScore: integer('risk_score').default(0),
    adminNotes: text('admin_notes').default(''),
    // KYC
    livenessSelfieUrl: text('liveness_selfie_url').default(''),
    nidFrontUrl: text('nid_front_url').default(''),
    nidBackUrl: text('nid_back_url').default(''),
    nidFrontR2Key: text('nid_front_r2_key').default(''),
    nidBackR2Key: text('nid_back_r2_key').default(''),
    // KYC Scores
    nidScore: integer('nid_score').default(0),
    selfieScore: integer('selfie_score').default(0),
    deviceScore: integer('device_score').default(0),
    // Stats
    totalCompleted: integer('total_completed').default(0),
    avgRating: doublePrecision('avg_rating').default(0),
    totalRatings: integer('total_ratings').default(0),
    consecutiveCancellations: integer('consecutive_cancellations').default(0),
    // Payment
    paymentMethods: jsonb('payment_methods').$type<string[]>().default(['CASH']),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('provider_profiles_approval_status_idx').on(table.approvalStatus),
    index('provider_profiles_available_approved_idx').on(table.isAvailable, table.approvalStatus),
    index('provider_profiles_risk_score_idx').on(table.riskScore),
  ],
);

// ════════════════════════════════════════════════════════
// Provider Devices
// ════════════════════════════════════════════════════════
export const providerDevices = pgTable(
  'provider_devices',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    providerId: text('provider_id').notNull().references(() => providerProfiles.id, { onDelete: 'cascade' }),
    deviceFingerprintHash: text('device_fingerprint_hash').notNull(),
    deviceInfo: text('device_info').default(''),
    deviceMeta: jsonb('device_meta').$type<{
      platform: string;
      osName?: string;
      osVersion?: string;
      deviceModel?: string;
      deviceManufacturer?: string;
      appVersion?: string;
      screenResolution?: string;
      language?: string;
      timezone?: string;
      isEmulator?: boolean;
      isRooted?: boolean;
      isVpn?: boolean;
    }>().notNull(),
    ipAddress: text('ip_address').default(''),
    loginCount: integer('login_count').default(0),
    riskFlags: jsonb('risk_flags').$type<string[]>().default([]),
    trustScore: integer('trust_score').default(100),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('provider_devices_provider_fingerprint_idx').on(table.providerId, table.deviceFingerprintHash),
    index('provider_devices_fingerprint_idx').on(table.deviceFingerprintHash),
    index('provider_devices_trust_score_idx').on(table.providerId, table.trustScore),
  ],
);

// ════════════════════════════════════════════════════════
// Provider Schedule
// ════════════════════════════════════════════════════════
export const providerSchedules = pgTable(
  'provider_schedules',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    providerId: text('provider_id').notNull().references(() => providerProfiles.id, { onDelete: 'cascade' }),
    weekday: integer('weekday').notNull(), // 0-6
    startTime: varchar('start_time', { length: 5 }).notNull(), // HH:mm
    endTime: varchar('end_time', { length: 5 }).notNull(),
    isEnabled: boolean('is_enabled').default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('provider_schedules_provider_weekday_idx').on(table.providerId, table.weekday),
    index('provider_schedules_weekday_enabled_idx').on(table.weekday, table.isEnabled),
  ],
);

// ════════════════════════════════════════════════════════
// Provider Locations
// ════════════════════════════════════════════════════════
export const providerLocations = pgTable(
  'provider_locations',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    providerId: text('provider_id').notNull().references(() => providerProfiles.id, { onDelete: 'cascade' }).unique(),
    longitude: doublePrecision('longitude').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    address: text('address').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
);

// ════════════════════════════════════════════════════════
// Service Categories
// ════════════════════════════════════════════════════════
export const serviceCategories = pgTable(
  'service_categories',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    name: varchar('name', { length: 100 }).notNull(),
    slug: varchar('slug', { length: 100 }).notNull().unique(),
    icon: text('icon').default(''),
    description: varchar('description', { length: 500 }).default(''),
    sortOrder: integer('sort_order').default(0),
    isActive: boolean('is_active').default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('service_categories_active_sort_idx').on(table.isActive, table.sortOrder),
  ],
);

// ════════════════════════════════════════════════════════
// Category Requests
// ════════════════════════════════════════════════════════
export const categoryRequests = pgTable(
  'category_requests',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    requestedBy: text('requested_by').notNull().references(() => users.id),
    requesterRole: userRoleEnum('requester_role').notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: varchar('description', { length: 500 }).default(''),
    status: categoryRequestStatusEnum('status').default('PENDING'),
    adminNote: varchar('admin_note', { length: 500 }).default(''),
    reviewedBy: text('reviewed_by').references(() => users.id),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdCategoryId: text('created_category_id').references(() => serviceCategories.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('category_requests_status_idx').on(table.status, table.createdAt),
    index('category_requests_requested_by_idx').on(table.requestedBy),
  ],
);

// ════════════════════════════════════════════════════════
// Service Templates
// ════════════════════════════════════════════════════════
export const serviceTemplates = pgTable(
  'service_templates',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    categoryId: text('category_id').notNull().references(() => serviceCategories.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    subtitle: varchar('subtitle', { length: 500 }).default(''),
    image: text('image').default(''),
    defaultWagesType: wagesTypeEnum('default_wages_type').default('PER_HOUR').notNull(),
    isActive: boolean('is_active').default(true),
    sortOrder: integer('sort_order').default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('service_templates_category_title_idx').on(table.categoryId, table.title),
    index('service_templates_category_active_sort_idx').on(table.categoryId, table.isActive, table.sortOrder),
  ],
);

// ════════════════════════════════════════════════════════
// Service Template Requests
// ════════════════════════════════════════════════════════
export const serviceTemplateRequests = pgTable(
  'service_template_requests',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    requestedBy: text('requested_by').notNull().references(() => users.id),
    categoryId: text('category_id').notNull().references(() => serviceCategories.id),
    title: varchar('title', { length: 200 }).notNull(),
    subtitle: varchar('subtitle', { length: 500 }).default(''),
    imageUrl: text('image_url').default(''),
    status: categoryRequestStatusEnum('status').default('PENDING'),
    adminNote: varchar('admin_note', { length: 500 }).default(''),
    reviewedBy: text('reviewed_by').references(() => users.id),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdTemplateId: text('created_template_id').references(() => serviceTemplates.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('service_template_requests_status_idx').on(table.status, table.createdAt),
    index('service_template_requests_requested_by_idx').on(table.requestedBy),
    index('service_template_requests_category_title_idx').on(table.categoryId, table.title, table.status),
  ],
);

// ════════════════════════════════════════════════════════
// Provider Services
// ════════════════════════════════════════════════════════
export const providerServices = pgTable(
  'provider_services',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    providerId: text('provider_id').notNull().references(() => providerProfiles.id, { onDelete: 'cascade' }),
    categoryId: text('category_id').notNull().references(() => serviceCategories.id),
    serviceTemplateId: text('service_template_id').notNull().references(() => serviceTemplates.id),
    description: varchar('description', { length: 1000 }).default(''),
    includes: jsonb('includes').$type<string[]>().default([]),
    excludes: jsonb('excludes').$type<string[]>().default([]),
    whyUse: jsonb('why_use').$type<string[]>().default([]),
    wagesType: wagesTypeEnum('wages_type').notNull(),
    rate: doublePrecision('rate').notNull(),
    isActive: boolean('is_active').default(true),
    isDeleted: boolean('is_deleted').default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('provider_services_provider_category_idx').on(table.providerId, table.categoryId, table.isDeleted),
    index('provider_services_category_active_idx').on(table.categoryId, table.isActive, table.isDeleted),
    index('provider_services_template_idx').on(table.serviceTemplateId),
  ],
);

// ════════════════════════════════════════════════════════
// Cart Items
// ════════════════════════════════════════════════════════
export const cartItems = pgTable(
  'cart_items',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    customerId: text('customer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    serviceId: text('service_id').notNull().references(() => providerServices.id),
    providerId: text('provider_id').notNull().references(() => providerProfiles.id),
    categoryId: text('category_id').notNull().references(() => serviceCategories.id),
    wagesType: wagesTypeEnum('wages_type').notNull(),
    rate: doublePrecision('rate').notNull(),
    quantity: integer('quantity').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('cart_items_customer_service_idx').on(table.customerId, table.serviceId),
    index('cart_items_customer_created_idx').on(table.customerId, table.createdAt),
  ],
);

// ════════════════════════════════════════════════════════
// Bookings
// ════════════════════════════════════════════════════════
export const bookings = pgTable(
  'bookings',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    customerId: text('customer_id').notNull().references(() => users.id),
    providerId: text('provider_id').notNull().references(() => providerProfiles.id),
    serviceId: text('service_id').notNull().references(() => providerServices.id),
    categoryId: text('category_id').notNull().references(() => serviceCategories.id),
    wagesType: wagesTypeEnum('wages_type').notNull(),
    rate: doublePrecision('rate').notNull(),
    quantity: integer('quantity').notNull(),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    // Service address (denormalized)
    serviceAddressLabel: text('service_address_label').default(''),
    serviceAddressArea: text('service_address_area').notNull(),
    serviceAddressCity: text('service_address_city').notNull(),
    serviceAddressLongitude: doublePrecision('service_address_longitude'),
    serviceAddressLatitude: doublePrecision('service_address_latitude'),
    pin: varchar('pin', { length: 10 }).notNull(),
    status: bookingStatusEnum('status').default('PENDING').notNull(),
    // Invoice
    invoiceBaseValue: doublePrecision('invoice_base_value').notNull(),
    invoicePlatformFeePercent: doublePrecision('invoice_platform_fee_percent').notNull(),
    invoicePlatformFee: doublePrecision('invoice_platform_fee').notNull(),
    invoiceVatRate: doublePrecision('invoice_vat_rate').notNull(),
    invoiceVatAmount: doublePrecision('invoice_vat_amount').notNull(),
    invoiceTotalInvoice: doublePrecision('invoice_total_invoice').notNull(),
    invoiceAdvancePercent: doublePrecision('invoice_advance_percent').notNull(),
    invoiceAdvanceAmount: doublePrecision('invoice_advance_amount').notNull(),
    invoiceDueAmount: doublePrecision('invoice_due_amount').notNull(),
    // Timer
    startedAt: timestamp('started_at', { withTimezone: true }),
    expectedEndAt: timestamp('expected_end_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    // Cancellation
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancellationReason: text('cancellation_reason'),
    cancelledBy: text('cancelled_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('bookings_customer_created_idx').on(table.customerId, table.createdAt),
    index('bookings_provider_created_idx').on(table.providerId, table.createdAt),
    index('bookings_status_idx').on(table.status),
    index('bookings_customer_status_idx').on(table.customerId, table.status),
    index('bookings_provider_status_idx').on(table.providerId, table.status),
    index('bookings_scheduled_at_idx').on(table.scheduledAt),
  ],
);

// ════════════════════════════════════════════════════════
// Booking Extensions
// ════════════════════════════════════════════════════════
export const bookingExtensions = pgTable(
  'booking_extensions',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    bookingId: text('booking_id').notNull().references(() => bookings.id, { onDelete: 'cascade' }),
    extraQuantity: integer('extra_quantity').notNull(),
    // Invoice
    invoiceBaseValue: doublePrecision('invoice_base_value').notNull(),
    invoicePlatformFeePercent: doublePrecision('invoice_platform_fee_percent').notNull(),
    invoicePlatformFee: doublePrecision('invoice_platform_fee').notNull(),
    invoiceVatRate: doublePrecision('invoice_vat_rate').notNull(),
    invoiceVatAmount: doublePrecision('invoice_vat_amount').notNull(),
    invoiceTotalInvoice: doublePrecision('invoice_total_invoice').notNull(),
    invoiceAdvancePercent: doublePrecision('invoice_advance_percent').notNull(),
    invoiceAdvanceAmount: doublePrecision('invoice_advance_amount').notNull(),
    invoiceDueAmount: doublePrecision('invoice_due_amount').notNull(),
    status: extensionStatusEnum('status').default('PENDING'),
    requestedAt: timestamp('requested_at', { withTimezone: true }).defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('booking_extensions_booking_id_idx').on(table.bookingId),
  ],
);

// ════════════════════════════════════════════════════════
// Favorites
// ════════════════════════════════════════════════════════
export const favorites = pgTable(
  'favorites',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    customerId: text('customer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    providerId: text('provider_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('favorites_customer_provider_idx').on(table.customerId, table.providerId),
    index('favorites_customer_created_idx').on(table.customerId, table.createdAt),
  ],
);

// ════════════════════════════════════════════════════════
// Payment Transactions
// ════════════════════════════════════════════════════════
export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    bookingId: text('booking_id').notNull().references(() => bookings.id),
    userId: text('user_id').notNull().references(() => users.id),
    amount: doublePrecision('amount').notNull(),
    currency: varchar('currency', { length: 10 }).default('BDT'),
    gateway: paymentGatewayEnum('gateway').notNull(),
    status: paymentStatusEnum('status').default('INITIATED'),
    type: paymentTypeEnum('type').notNull(),
    gatewayTransactionId: text('gateway_transaction_id').unique(),
    gatewayResponse: jsonb('gateway_response'),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    redirectUrl: text('redirect_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('payment_transactions_booking_id_idx').on(table.bookingId),
    index('payment_transactions_user_created_idx').on(table.userId, table.createdAt),
  ],
);

// ════════════════════════════════════════════════════════
// Wallets
// ════════════════════════════════════════════════════════
export const wallets = pgTable(
  'wallets',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }).unique(),
    balance: doublePrecision('balance').default(0).notNull(),
    currency: varchar('currency', { length: 10 }).default('BDT'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
);

// ════════════════════════════════════════════════════════
// Wallet Ledger (append-only)
// ════════════════════════════════════════════════════════
export const walletLedger = pgTable(
  'wallet_ledger',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    walletId: text('wallet_id').notNull().references(() => wallets.id),
    bookingId: text('booking_id').references(() => bookings.id),
    amount: doublePrecision('amount').notNull(),
    direction: ledgerDirectionEnum('direction').notNull(),
    category: ledgerCategoryEnum('category').notNull(),
    description: text('description').default(''),
    idempotencyKey: text('idempotency_key').notNull(),
    balanceAfter: doublePrecision('balance_after').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wallet_ledger_wallet_idempotency_idx').on(table.walletId, table.idempotencyKey),
    index('wallet_ledger_wallet_created_idx').on(table.walletId, table.createdAt),
    index('wallet_ledger_booking_id_idx').on(table.bookingId),
  ],
);

// ════════════════════════════════════════════════════════
// Vouchers
// ════════════════════════════════════════════════════════
export const vouchers = pgTable(
  'vouchers',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id),
    code: varchar('code', { length: 50 }).notNull().unique(),
    amount: doublePrecision('amount').notNull(),
    status: voucherStatusEnum('status').default('ACTIVE'),
    reason: text('reason').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    bookingId: text('booking_id').references(() => bookings.id),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('vouchers_user_created_idx').on(table.userId, table.createdAt),
    index('vouchers_expires_at_idx').on(table.expiresAt),
    index('vouchers_user_status_idx').on(table.userId, table.status),
  ],
);

// ════════════════════════════════════════════════════════
// Conversations
// ════════════════════════════════════════════════════════
export const conversations = pgTable(
  'conversations',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    participantA: text('participant_a').notNull().references(() => users.id),
    participantB: text('participant_b').notNull().references(() => users.id),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).defaultNow(),
    lastMessagePreview: text('last_message_preview').default(''),
    unreadCountA: integer('unread_count_a').default(0), // unread for participant A
    unreadCountB: integer('unread_count_b').default(0), // unread for participant B
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('conversations_participants_idx').on(table.participantA, table.participantB),
    index('conversations_participant_a_last_msg_idx').on(table.participantA, table.lastMessageAt),
    index('conversations_participant_b_last_msg_idx').on(table.participantB, table.lastMessageAt),
  ],
);

// ════════════════════════════════════════════════════════
// Messages
// ════════════════════════════════════════════════════════
export const messages = pgTable(
  'messages',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    conversationId: text('conversation_id').notNull().references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: text('sender_id').notNull().references(() => users.id),
    content: text('content').notNull(),
    type: messageTypeEnum('type').default('TEXT'),
    readBy: jsonb('read_by').$type<string[]>().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('messages_conversation_created_idx').on(table.conversationId, table.createdAt),
  ],
);

// ════════════════════════════════════════════════════════
// Call Logs
// ════════════════════════════════════════════════════════
export const callLogs = pgTable(
  'call_logs',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    callerId: text('caller_id').notNull().references(() => users.id),
    receiverId: text('receiver_id').notNull().references(() => users.id),
    type: callTypeEnum('type').notNull(),
    status: callStatusEnum('status').default('INITIATED'),
    channelName: text('channel_name').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    duration: integer('duration'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('call_logs_caller_created_idx').on(table.callerId, table.createdAt),
    index('call_logs_receiver_created_idx').on(table.receiverId, table.createdAt),
    index('call_logs_channel_name_idx').on(table.channelName),
  ],
);

// ════════════════════════════════════════════════════════
// Notifications
// ════════════════════════════════════════════════════════
export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    type: notificationTypeEnum('type').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    body: varchar('body', { length: 500 }).notNull(),
    payload: jsonb('payload').default({}),
    isRead: boolean('is_read').default(false),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('notifications_user_created_idx').on(table.userId, table.createdAt),
    index('notifications_user_read_idx').on(table.userId, table.isRead),
  ],
);

// ════════════════════════════════════════════════════════
// Platform Settings
// ════════════════════════════════════════════════════════
export const platformSettings = pgTable(
  'platform_settings',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    key: varchar('key', { length: 100 }).notNull().unique(),
    value: doublePrecision('value').notNull(),
    description: text('description').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
);

// ════════════════════════════════════════════════════════
// Counters (for sequential ID generation)
// ════════════════════════════════════════════════════════
export const counters = pgTable(
  'counters',
  {
    id: varchar('id', { length: 100 }).primaryKey(), // e.g. 'sohojogiId'
    seq: integer('seq').default(0).notNull(),
  },
);

// ════════════════════════════════════════════════════════
// Platform Settings Keys
// ════════════════════════════════════════════════════════
export const PLATFORM_SETTINGS_KEYS = {
  ADVANCE_PAYMENT_PERCENT: 'advancePaymentPercent',
  PLATFORM_FEE_PERCENT: 'platformFeePercent',
  VAT_PERCENT: 'vatPercent',
  HOURS_PER_DAY: 'hoursPerDay',
  DEVICE_MAX_PER_PROVIDER: 'deviceMaxPerProvider',
  DEVICE_WARNING_THRESHOLD: 'deviceWarningThreshold',
  DEVICE_MIN_ANDROID_VERSION: 'deviceMinAndroidVersion',
  DEVICE_MIN_IOS_VERSION: 'deviceMinIosVersion',
  DEVICE_MIN_APP_VERSION: 'deviceMinAppVersion',
} as const;

// ════════════════════════════════════════════════════════
// Relations
// ════════════════════════════════════════════════════════
export const usersRelations = relations(users, ({ one, many }) => ({
  customer: one(customers, { fields: [users.id], references: [customers.userId] }),
  providerProfile: one(providerProfiles, { fields: [users.id], references: [providerProfiles.userId] }),
  addresses: many(addresses),
  notifications: many(notifications),
  refreshTokens: many(refreshTokens),
}));

export const customersRelations = relations(customers, ({ one }) => ({
  user: one(users, { fields: [customers.userId], references: [users.id] }),
}));

export const providerProfilesRelations = relations(providerProfiles, ({ one, many }) => ({
  user: one(users, { fields: [providerProfiles.userId], references: [users.id] }),
  devices: many(providerDevices),
  schedules: many(providerSchedules),
  location: one(providerLocations, { fields: [providerProfiles.id], references: [providerLocations.providerId] }),
  services: many(providerServices),
}));

export const providerDevicesRelations = relations(providerDevices, ({ one }) => ({
  provider: one(providerProfiles, { fields: [providerDevices.providerId], references: [providerProfiles.id] }),
}));

export const providerSchedulesRelations = relations(providerSchedules, ({ one }) => ({
  provider: one(providerProfiles, { fields: [providerSchedules.providerId], references: [providerProfiles.id] }),
}));

export const providerLocationsRelations = relations(providerLocations, ({ one }) => ({
  provider: one(providerProfiles, { fields: [providerLocations.providerId], references: [providerProfiles.id] }),
}));

export const providerServicesRelations = relations(providerServices, ({ one }) => ({
  provider: one(providerProfiles, { fields: [providerServices.providerId], references: [providerProfiles.id] }),
  category: one(serviceCategories, { fields: [providerServices.categoryId], references: [serviceCategories.id] }),
  serviceTemplate: one(serviceTemplates, { fields: [providerServices.serviceTemplateId], references: [serviceTemplates.id] }),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  customer: one(users, { fields: [bookings.customerId], references: [users.id] }),
  provider: one(providerProfiles, { fields: [bookings.providerId], references: [providerProfiles.id] }),
  service: one(providerServices, { fields: [bookings.serviceId], references: [providerServices.id] }),
  category: one(serviceCategories, { fields: [bookings.categoryId], references: [serviceCategories.id] }),
  extensions: many(bookingExtensions),
}));

export const bookingExtensionsRelations = relations(bookingExtensions, ({ one }) => ({
  booking: one(bookings, { fields: [bookingExtensions.bookingId], references: [bookings.id] }),
}));

export const walletsRelations = relations(wallets, ({ one, many }) => ({
  user: one(users, { fields: [wallets.userId], references: [users.id] }),
  ledger: many(walletLedger),
}));

export const walletLedgerRelations = relations(walletLedger, ({ one }) => ({
  wallet: one(wallets, { fields: [walletLedger.walletId], references: [wallets.id] }),
}));

export const conversationsRelations = relations(conversations, ({ many }) => ({
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
}));
