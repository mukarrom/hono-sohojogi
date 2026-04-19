import { z } from 'zod';
import { CallType } from '../../shared/enums';

export const initiateCallSchema = {
  body: z.object({
    receiverId: z.string().min(1, 'Receiver ID is required'),
    type: z.nativeEnum(CallType),
  }),
};

export const callIdParamSchema = {
  params: z.object({
    id: z.string().min(1, 'Call ID is required'),
  }),
};

export const agoraTokenQuerySchema = {
  query: z.object({
    channelName: z.string().min(1, 'Channel name is required'),
  }),
};
