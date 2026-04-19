import { eq, and, desc, count } from 'drizzle-orm';
import { db } from '../../config/db';
import { notifications } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { NotificationType } from '../../shared/enums';

export async function list(userId: string, page: number = 1, limit: number = 20) {
  const offset = (page - 1) * limit;

  const [items, [totalResult]] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(notifications)
      .where(eq(notifications.userId, userId)),
  ]);

  const totalDocuments = totalResult?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);

  return {
    data: items,
    meta: {
      totalDocuments,
      totalPages,
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function markAsRead(userId: string, id: string) {
  const [notification] = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .limit(1);

  if (!notification) {
    throw new AppError(
      'Notification not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  const [updated] = await db
    .update(notifications)
    .set({
      isRead: true,
      readAt: new Date(),
    })
    .where(eq(notifications.id, id))
    .returning();

  return updated;
}

export async function markAllAsRead(userId: string) {
  await db
    .update(notifications)
    .set({
      isRead: true,
      readAt: new Date(),
    })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));

  return { message: 'All notifications marked as read' };
}

export async function getUnreadCount(userId: string) {
  const [result] = await db
    .select({ total: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));

  return { unreadCount: result?.total ?? 0 };
}

export async function create(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  payload?: Record<string, unknown>,
) {
  const [notification] = await db
    .insert(notifications)
    .values({
      userId,
      type,
      title,
      body,
      payload: payload ?? {},
    })
    .returning();

  logger.info(`Notification created: ${notification.id} for user ${userId}, type: ${type}`);

  return notification;
}
