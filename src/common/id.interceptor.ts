import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map } from 'rxjs';

// The admin panel was built against MongoDB and reads `_id` everywhere.
// Mirror every entity `id` as `_id` in responses (ids stay UUIDs).
const withMongoIds = (value: any, seen = new WeakSet()): any => {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  if (seen.has(value)) return value;
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => withMongoIds(v, seen));
  const out: any = {};
  for (const [k, v] of Object.entries(value)) out[k] = withMongoIds(v, seen);
  if (typeof out.id === 'string' && out._id === undefined) out._id = out.id;
  return out;
};

@Injectable()
export class MongoIdInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((data) => (Buffer.isBuffer(data) ? data : withMongoIds(data))));
  }
}
