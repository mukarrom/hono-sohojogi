import type { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import * as providerService from './provider.service';

export async function getProfile(c: Context) {
  const { userId } = c.get('user');
  const profile = await providerService.getProfile(userId);
  return sendResponse(c, 200, 'Provider profile retrieved', profile);
}

export async function updateProfile(c: Context) {
  const { userId } = c.get('user');
  const body = await c.req.json();
  const updated = await providerService.updateProfile(userId, body);
  return sendResponse(c, 200, 'Provider profile updated', updated);
}

export async function updateAvailability(c: Context) {
  const { userId } = c.get('user');
  const { isAvailable } = await c.req.json();
  const updated = await providerService.updateAvailability(userId, isAvailable);
  return sendResponse(c, 200, 'Availability updated', updated);
}

export async function getDailySchedule(c: Context) {
  const { userId } = c.get('user');
  const profile = await providerService.getProfile(userId);
  const schedules = await providerService.getDailySchedule(profile!.id);
  return sendResponse(c, 200, 'Daily schedule retrieved', schedules);
}

export async function updateDailySchedule(c: Context) {
  const { userId } = c.get('user');
  const body = await c.req.json();
  const profile = await providerService.getProfile(userId);
  const schedule = await providerService.updateDailySchedule(profile!.id, body);
  return sendResponse(c, 200, 'Daily schedule updated', schedule);
}

export async function uploadLivenessSelfie(c: Context) {
  const { userId } = c.get('user');

  const formData = await c.req.formData();
  const file = formData.get('selfie');
  if (!file || !(file instanceof File)) {
    throw new AppError(
      'Selfie file is required',
      ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const updated = await providerService.uploadLivenessSelfie(userId, buffer);
  return sendResponse(c, 200, 'Liveness selfie uploaded', updated);
}

export async function submitKyc(c: Context) {
  const { userId } = c.get('user');

  const formData = await c.req.formData();
  const nidFront = formData.get('nidFront');
  const nidBack = formData.get('nidBack');

  if (!nidFront || !(nidFront instanceof File)) {
    throw new AppError(
      'NID front image is required',
      ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
      ErrorCode.VALIDATION_ERROR,
    );
  }
  if (!nidBack || !(nidBack instanceof File)) {
    throw new AppError(
      'NID back image is required',
      ErrorCodeStatus[ErrorCode.VALIDATION_ERROR],
      ErrorCode.VALIDATION_ERROR,
    );
  }

  const [nidFrontBuffer, nidBackBuffer] = await Promise.all([
    nidFront.arrayBuffer().then((ab) => Buffer.from(ab)),
    nidBack.arrayBuffer().then((ab) => Buffer.from(ab)),
  ]);

  const updated = await providerService.submitKyc(userId, nidFrontBuffer, nidBackBuffer);
  return sendResponse(c, 200, 'KYC documents submitted', updated);
}

export async function getKycDocumentUrl(c: Context) {
  const { userId } = c.get('user');
  const urls = await providerService.getKycDocumentUrl(userId);
  return sendResponse(c, 200, 'KYC document URLs retrieved', urls);
}

export async function getServiceArea(c: Context) {
  const { userId } = c.get('user');
  const area = await providerService.getServiceArea(userId);
  return sendResponse(c, 200, 'Service area retrieved', area);
}

export async function updateServiceArea(c: Context) {
  const { userId } = c.get('user');
  const body = await c.req.json();
  const updated = await providerService.updateServiceArea(userId, body);
  return sendResponse(c, 200, 'Service area updated', updated);
}

export async function registerDevice(c: Context) {
  const { userId } = c.get('user');
  const body = await c.req.json();
  const ipAddress =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    '0.0.0.0';
  const device = await providerService.registerDevice(userId, body, ipAddress);
  return sendResponse(c, 201, 'Device registered', device);
}

export async function getDevices(c: Context) {
  const { userId } = c.get('user');
  const page = Number(c.req.query('page') || '1');
  const limit = Number(c.req.query('limit') || '20');
  const result = await providerService.getDevices(userId, page, limit);
  return sendResponse(c, 200, 'Devices retrieved', result.devices, result.meta);
}

export async function getDevice(c: Context) {
  const { userId } = c.get('user');
  const hash = c.req.param('deviceFingerprintHash')!;
  const device = await providerService.getDevice(userId, hash);
  return sendResponse(c, 200, 'Device retrieved', device);
}

export async function verifyKyc(c: Context) {
  const providerId = c.req.param('providerId')!;
  const { action, adminNotes } = await c.req.json();
  const updated = await providerService.verifyKyc(providerId, action, adminNotes);
  return sendResponse(c, 200, `KYC ${action}d successfully`, updated);
}
