import { eq, and, or, desc, count, sql } from 'drizzle-orm';
import { db } from '../../config/db';
import { conversations, messages } from '../../db/schema';
import { AppError } from '../../shared/errors';
import { ErrorCode, ErrorCodeStatus } from '../../shared/errors';
import { logger } from '../../shared/utils';
import { MessageType } from '../../shared/enums';

export async function listConversations(userId: string) {
  const result = await db
    .select()
    .from(conversations)
    .where(
      or(
        eq(conversations.participantA, userId),
        eq(conversations.participantB, userId),
      ),
    )
    .orderBy(desc(conversations.lastMessageAt));

  return result;
}

export async function createConversation(userId: string, participantId: string) {
  // Normalize participant order: smaller id = A
  const participantA = userId < participantId ? userId : participantId;
  const participantB = userId < participantId ? participantId : userId;

  // Check if conversation already exists
  const [existing] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.participantA, participantA),
        eq(conversations.participantB, participantB),
      ),
    )
    .limit(1);

  if (existing) {
    return existing;
  }

  const [conversation] = await db
    .insert(conversations)
    .values({
      participantA,
      participantB,
      lastMessageAt: new Date(),
      lastMessagePreview: '',
      unreadCountA: 0,
      unreadCountB: 0,
    })
    .returning();

  logger.info(`Conversation created: ${conversation.id} between ${participantA} and ${participantB}`);

  return conversation;
}

function isParticipant(conv: typeof conversations.$inferSelect, userId: string): boolean {
  return conv.participantA === userId || conv.participantB === userId;
}

export async function getMessages(
  userId: string,
  conversationId: string,
  page: number = 1,
  limit: number = 50,
) {
  // Verify user is participant
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!conversation) {
    throw new AppError(
      'Conversation not found',
      ErrorCodeStatus[ErrorCode.CONVERSATION_NOT_FOUND],
      ErrorCode.CONVERSATION_NOT_FOUND,
    );
  }

  if (!isParticipant(conversation, userId)) {
    throw new AppError(
      'Conversation not found',
      ErrorCodeStatus[ErrorCode.CONVERSATION_NOT_FOUND],
      ErrorCode.CONVERSATION_NOT_FOUND,
    );
  }

  const offset = (page - 1) * limit;

  const [msgs, [totalResult]] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: count() })
      .from(messages)
      .where(eq(messages.conversationId, conversationId)),
  ]);

  const totalDocuments = totalResult?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);

  return {
    data: msgs,
    meta: {
      totalDocuments,
      totalPages,
      currentPage: page,
      limitPerPage: limit,
    },
  };
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  content: string,
  type: MessageType = MessageType.TEXT,
) {
  // Verify user is participant
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!conversation) {
    throw new AppError(
      'Conversation not found',
      ErrorCodeStatus[ErrorCode.CONVERSATION_NOT_FOUND],
      ErrorCode.CONVERSATION_NOT_FOUND,
    );
  }

  if (!isParticipant(conversation, userId)) {
    throw new AppError(
      'Conversation not found',
      ErrorCodeStatus[ErrorCode.CONVERSATION_NOT_FOUND],
      ErrorCode.CONVERSATION_NOT_FOUND,
    );
  }

  // Insert message
  const [message] = await db
    .insert(messages)
    .values({
      conversationId,
      senderId: userId,
      content,
      type,
    })
    .returning();

  // Update conversation metadata
  const preview = content.length > 100 ? content.substring(0, 100) + '...' : content;
  const isUserA = conversation.participantA === userId;

  await db
    .update(conversations)
    .set({
      lastMessageAt: new Date(),
      lastMessagePreview: preview,
      // Increment unread count for the OTHER participant
      ...(isUserA
        ? { unreadCountB: (conversation.unreadCountB ?? 0) + 1 }
        : { unreadCountA: (conversation.unreadCountA ?? 0) + 1 }),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conversationId));

  return message;
}

export async function markAsRead(userId: string, conversationId: string) {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!conversation) {
    throw new AppError(
      'Conversation not found',
      ErrorCodeStatus[ErrorCode.CONVERSATION_NOT_FOUND],
      ErrorCode.CONVERSATION_NOT_FOUND,
    );
  }

  if (!isParticipant(conversation, userId)) {
    throw new AppError(
      'Conversation not found',
      ErrorCodeStatus[ErrorCode.CONVERSATION_NOT_FOUND],
      ErrorCode.CONVERSATION_NOT_FOUND,
    );
  }

  const isUserA = conversation.participantA === userId;

  await db
    .update(conversations)
    .set({
      ...(isUserA ? { unreadCountA: 0 } : { unreadCountB: 0 }),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conversationId));

  return { conversationId, unreadCount: 0 };
}

export async function getUnreadCount(userId: string) {
  const userConversations = await db
    .select()
    .from(conversations)
    .where(
      or(
        eq(conversations.participantA, userId),
        eq(conversations.participantB, userId),
      ),
    );

  let totalUnread = 0;
  for (const conv of userConversations) {
    if (conv.participantA === userId) {
      totalUnread += conv.unreadCountA ?? 0;
    } else {
      totalUnread += conv.unreadCountB ?? 0;
    }
  }

  return { unreadCount: totalUnread };
}
