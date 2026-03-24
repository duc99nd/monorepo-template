import { type ArgumentMetadata, Injectable, type PipeTransform } from '@nestjs/common';
import * as DOMPurify from 'isomorphic-dompurify';

@Injectable()
export class SanitizePipe implements PipeTransform {
  transform(value: unknown, _metadata: ArgumentMetadata) {
    if (typeof value === 'string') {
      return DOMPurify.sanitize(value);
    }

    // Recursive sanitization for objects/arrays?
    // Usually only needed for specific rich text fields, but generic protection is good.
    // For safety, let's keep it simple: mainly for string inputs.
    // If we want recursive:
    if (value && typeof value === 'object') {
      // Deeply sanitize? Maybe overkill for now. User spec asked for "Input Sanitization".
      // Let's implement basics.
      return this.sanitizeObject(value);
    }

    return value;
  }

  private sanitizeObject(obj: unknown): unknown {
    if (Array.isArray(obj)) {
      return obj.map((v) => this.sanitizeObject(v));
    }
    if (obj !== null && typeof obj === 'object') {
      const newObj: Record<string, unknown> = {};
      // Helper to safely iterate keys
      const safeObj = obj as Record<string, unknown>;

      for (const key in safeObj) {
        if (Object.prototype.hasOwnProperty.call(safeObj, key)) {
          if (typeof safeObj[key] === 'string') {
            newObj[key] = DOMPurify.sanitize(safeObj[key] as string);
          } else {
            newObj[key] = this.sanitizeObject(safeObj[key]);
          }
        }
      }
      return newObj;
    }
    return obj;
  }
}
