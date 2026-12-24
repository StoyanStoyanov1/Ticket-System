import { BadRequestException } from '@nestjs/common';
import { isISO8601, isUUID } from 'class-validator';

export interface Cursor {
  createdAt: Date;
  id: string;
}

export function encodeCursor({ createdAt, id }: Cursor): string {
  return Buffer.from(JSON.stringify([createdAt, id])).toString('base64url');
}

export function decodeCursor(cursor: string): Cursor {
  try {
    const [createdAt, id] = JSON.parse(
      Buffer.from(cursor, 'base64url').toString(),
    );
    if (isISO8601(createdAt) && isUUID(id)) {
      return { createdAt: new Date(createdAt), id };
    }
  } catch {
    throw new BadRequestException('Invalid cursor');
  }
  throw new BadRequestException('Invalid cursor');
}
