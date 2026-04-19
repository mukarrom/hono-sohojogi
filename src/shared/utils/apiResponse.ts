import { Context } from 'hono';
import { StatusCode } from 'hono/utils/http-status';

export interface IMeta {
  totalDocuments: number;
  totalPages: number;
  currentPage: number;
  limitPerPage: number;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  statusCode: number;
  data?: T;
  meta?: IMeta;
}

export function sendResponse<T>(
  c: Context,
  statusCode: StatusCode,
  message: string,
  data?: T,
  meta?: IMeta,
) {
  const response: ApiResponse<T> = {
    success: statusCode >= 200 && statusCode < 300,
    message,
    statusCode,
    data,
    meta,
  };
  return c.json(response, statusCode as any);
}
