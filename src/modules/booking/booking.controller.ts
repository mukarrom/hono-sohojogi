import type { Context } from 'hono';
import { sendResponse } from '../../shared/utils';
import * as bookingService from './booking.service';

export async function create(c: Context) {
  const user = c.get('user');
  const body = await c.req.json();
  const booking = await bookingService.create(user.userId, body);
  return sendResponse(c, 201, 'Booking created successfully', booking);
}

export async function list(c: Context) {
  const user = c.get('user');
  const query = c.req.query();
  const result = await bookingService.list(user.userId, user.role, {
    status: query.status,
    page: query.page ? Number(query.page) : undefined,
    limit: query.limit ? Number(query.limit) : undefined,
  });
  return sendResponse(c, 200, 'Bookings retrieved successfully', result.data, result.meta);
}

export async function getById(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const booking = await bookingService.getById(user.userId, id);
  return sendResponse(c, 200, 'Booking retrieved successfully', booking);
}

export async function accept(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const booking = await bookingService.accept(user.userId, id);
  return sendResponse(c, 200, 'Booking accepted successfully', booking);
}

export async function cancel(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const body = await c.req.json();
  const booking = await bookingService.cancel(user.userId, id, body.reason);
  return sendResponse(c, 200, 'Booking cancelled successfully', booking);
}

export async function verifyPin(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const body = await c.req.json();
  const booking = await bookingService.verifyPin(user.userId, id, body.pin);
  return sendResponse(c, 200, 'PIN verified, booking started', booking);
}

export async function requestExtension(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const body = await c.req.json();
  const extension = await bookingService.requestExtension(user.userId, id, body.extraQuantity);
  return sendResponse(c, 201, 'Extension requested successfully', extension);
}

export async function approveExtension(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const booking = await bookingService.approveExtension(user.userId, id);
  return sendResponse(c, 200, 'Extension approved successfully', booking);
}

export async function rejectExtension(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const booking = await bookingService.rejectExtension(user.userId, id);
  return sendResponse(c, 200, 'Extension rejected successfully', booking);
}

export async function cashReceived(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const booking = await bookingService.cashReceived(user.userId, id);
  return sendResponse(c, 200, 'Cash received marked successfully', booking);
}

export async function cashConfirm(c: Context) {
  const user = c.get('user');
  const id = c.req.param('id')!;
  const booking = await bookingService.cashConfirm(user.userId, id);
  return sendResponse(c, 200, 'Cash confirmed, booking completed', booking);
}
