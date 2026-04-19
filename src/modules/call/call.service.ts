import { eq, and, or, desc, count } from 'drizzle-orm';
import { db } from '../../config/db';
import { callLogs } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { CallStatus, CallType } from '../../shared/enums';
import config from '../../config';

interface InitiateCallData {
  receiverId: string;
  type: CallType;
}

export async function initiate(userId: string, data: InitiateCallData) {
  const channelName = crypto.randomUUID();

  const [callLog] = await db
    .insert(callLogs)
    .values({
      callerId: userId,
      receiverId: data.receiverId,
      type: data.type,
      status: CallStatus.INITIATED,
      channelName,
    })
    .returning();

  logger.info(`Call initiated: ${callLog.id} from ${userId} to ${data.receiverId}`);

  return callLog;
}

export async function answer(userId: string, callId: string) {
  const [call] = await db
    .select()
    .from(callLogs)
    .where(eq(callLogs.id, callId))
    .limit(1);

  if (!call) {
    throw new AppError(
      'Call not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // Only the receiver can answer
  if (call.receiverId !== userId) {
    throw new AppError(
      'Only the receiver can answer the call',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  if (call.status !== CallStatus.INITIATED && call.status !== CallStatus.RINGING) {
    throw new AppError(
      'Call cannot be answered in its current state',
      ErrorCodeStatus[ErrorCode.BAD_REQUEST],
      ErrorCode.BAD_REQUEST,
    );
  }

  const [updated] = await db
    .update(callLogs)
    .set({
      status: CallStatus.ANSWERED,
      startedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(callLogs.id, callId))
    .returning();

  logger.info(`Call answered: ${callId}`);

  return updated;
}

export async function reject(userId: string, callId: string) {
  const [call] = await db
    .select()
    .from(callLogs)
    .where(eq(callLogs.id, callId))
    .limit(1);

  if (!call) {
    throw new AppError(
      'Call not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  if (call.receiverId !== userId) {
    throw new AppError(
      'Only the receiver can reject the call',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  if (call.status !== CallStatus.INITIATED && call.status !== CallStatus.RINGING) {
    throw new AppError(
      'Call cannot be rejected in its current state',
      ErrorCodeStatus[ErrorCode.BAD_REQUEST],
      ErrorCode.BAD_REQUEST,
    );
  }

  const [updated] = await db
    .update(callLogs)
    .set({
      status: CallStatus.REJECTED,
      endedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(callLogs.id, callId))
    .returning();

  logger.info(`Call rejected: ${callId}`);

  return updated;
}

export async function end(userId: string, callId: string) {
  const [call] = await db
    .select()
    .from(callLogs)
    .where(eq(callLogs.id, callId))
    .limit(1);

  if (!call) {
    throw new AppError(
      'Call not found',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // Either caller or receiver can end
  if (call.callerId !== userId && call.receiverId !== userId) {
    throw new AppError(
      'You are not a participant of this call',
      ErrorCodeStatus[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
    );
  }

  const now = new Date();
  let duration: number | null = null;

  if (call.startedAt) {
    duration = Math.round((now.getTime() - call.startedAt.getTime()) / 1000);
  }

  const [updated] = await db
    .update(callLogs)
    .set({
      status: CallStatus.ENDED,
      endedAt: now,
      duration,
      updatedAt: now,
    })
    .where(eq(callLogs.id, callId))
    .returning();

  logger.info(`Call ended: ${callId}, duration: ${duration}s`);

  return updated;
}

export async function getHistory(userId: string, page: number = 1, limit: number = 20) {
  const offset = (page - 1) * limit;

  const [calls, [totalResult]] = await Promise.all([
    db
      .select()
      .from(callLogs)
      .where(
        or(
          eq(callLogs.callerId, userId),
          eq(callLogs.receiverId, userId),
        ),
      )
      .orderBy(desc(callLogs.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(callLogs)
      .where(
        or(
          eq(callLogs.callerId, userId),
          eq(callLogs.receiverId, userId),
        ),
      ),
  ]);

  const totalDocuments = totalResult?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);

  return {
    data: calls,
    meta: {
      totalDocuments,
      totalPages,
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function getToken(userId: string, channelName: string) {
  // Verify user is a participant of a call with this channel
  const [call] = await db
    .select()
    .from(callLogs)
    .where(
      and(
        eq(callLogs.channelName, channelName),
        or(
          eq(callLogs.callerId, userId),
          eq(callLogs.receiverId, userId),
        ),
      ),
    )
    .limit(1);

  if (!call) {
    throw new AppError(
      'Call not found or you are not a participant',
      ErrorCodeStatus[ErrorCode.NOT_FOUND],
      ErrorCode.NOT_FOUND,
    );
  }

  // Generate Agora RTC token
  // Using agora-token library: RtcTokenBuilder.buildTokenWithUid
  // For production, install agora-token and use:
  // import { RtcTokenBuilder, RtcRole } from 'agora-token';
  const { appId, appCertificate } = config.agora;

  if (!appId || !appCertificate) {
    throw new AppError(
      'Agora credentials not configured',
      ErrorCodeStatus[ErrorCode.INTERNAL_ERROR],
      ErrorCode.INTERNAL_ERROR,
    );
  }

  // Stub: In production, use agora-token library to generate a real token
  // const uid = 0;
  // const role = RtcRole.PUBLISHER;
  // const privilegeExpireTime = Math.floor(Date.now() / 1000) + 3600;
  // const token = RtcTokenBuilder.buildTokenWithUid(appId, appCertificate, channelName, uid, role, privilegeExpireTime);
  const token = `agora_token_${channelName}_${Date.now()}`;

  logger.info(`Agora token generated for channel ${channelName}, user ${userId}`);

  return {
    token,
    appId,
    channelName,
    callId: call.id,
  };
}
