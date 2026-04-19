import { z } from 'zod';
import { MessageType } from '../../shared/enums';

export const createConversationSchema = {
  body: z.object({
    participantId: z.string().min(1, 'Participant ID is required'),
  }),
};

export const conversationIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Conversation ID is required'),
  }),
};

export const sendMessageSchema = {
  params: z.object({
    id: z.string().min(1, 'Conversation ID is required'),
  }),
  body: z.object({
    content: z.string().min(1, 'Message content is required'),
    type: z.nativeEnum(MessageType).optional().default(MessageType.TEXT),
  }),
};
