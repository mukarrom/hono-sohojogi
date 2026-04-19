import { Hono } from 'hono';
import { authenticate } from '../../shared/middlewares';
import { authorize } from '../../shared/middlewares';
import { validateRequest } from '../../shared/middlewares';
import { UserRole } from '../../shared/enums';
import {
  updateProviderProfileSchema,
  updateAvailabilitySchema,
  setDailyScheduleSchema,
  verifyKycSchema,
  updateServiceAreaValidationSchema,
  registerProviderDeviceSchema,
  listProviderDevicesSchema,
  getProviderDeviceSchema,
} from './provider.validation';
import * as providerController from './provider.controller';

const app = new Hono();

// ── All routes require authentication ──────────────────────
app.use('*', authenticate);

// ── Profile ────────────────────────────────────────────────
app.get(
  '/profile',
  authorize(UserRole.PROVIDER),
  providerController.getProfile,
);

app.patch(
  '/profile',
  authorize(UserRole.PROVIDER),
  validateRequest(updateProviderProfileSchema),
  providerController.updateProfile,
);

// ── Availability ───────────────────────────────────────────
app.patch(
  '/availability',
  authorize(UserRole.PROVIDER),
  validateRequest(updateAvailabilitySchema),
  providerController.updateAvailability,
);

// ── Daily Schedule ─────────────────────────────────────────
app.get(
  '/daily-schedule',
  authorize(UserRole.PROVIDER),
  providerController.getDailySchedule,
);

app.patch(
  '/daily-schedule',
  authorize(UserRole.PROVIDER),
  validateRequest(setDailyScheduleSchema),
  providerController.updateDailySchedule,
);

// ── KYC ────────────────────────────────────────────────────
app.post(
  '/kyc/liveness',
  authorize(UserRole.PROVIDER),
  providerController.uploadLivenessSelfie,
);

app.post(
  '/kyc/submit',
  authorize(UserRole.PROVIDER),
  providerController.submitKyc,
);

app.get(
  '/kyc/document-url',
  authorize(UserRole.PROVIDER),
  providerController.getKycDocumentUrl,
);

// ── Service Area ───────────────────────────────────────────
app.get(
  '/service-area',
  authorize(UserRole.PROVIDER),
  providerController.getServiceArea,
);

app.put(
  '/service-area',
  authorize(UserRole.PROVIDER),
  validateRequest(updateServiceAreaValidationSchema),
  providerController.updateServiceArea,
);

// ── Devices ────────────────────────────────────────────────
app.post(
  '/devices',
  authorize(UserRole.PROVIDER),
  validateRequest(registerProviderDeviceSchema),
  providerController.registerDevice,
);

app.get(
  '/devices',
  authorize(UserRole.PROVIDER),
  validateRequest(listProviderDevicesSchema),
  providerController.getDevices,
);

app.get(
  '/devices/:deviceFingerprintHash',
  authorize(UserRole.PROVIDER),
  validateRequest(getProviderDeviceSchema),
  providerController.getDevice,
);

// ── Admin KYC Verification ─────────────────────────────────
app.patch(
  '/:providerId/kyc/verify',
  authorize(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(verifyKycSchema),
  providerController.verifyKyc,
);

export default app;
