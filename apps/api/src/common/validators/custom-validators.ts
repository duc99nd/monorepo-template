import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type ValidationArguments,
  type ValidationOptions,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
  registerDecorator,
} from 'class-validator';

export function Trim(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'trim',
      target: object.constructor,
      propertyName,
      constraints: [],
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          return typeof value === 'string' && value.trim() === value;
        },
        defaultMessage(validationArguments?: ValidationArguments) {
          return `${validationArguments?.property} should not start or end with whitespace`;
        },
      },
    });
  };
}

export function NoHTML(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'noHTML',
      target: object.constructor,
      propertyName,
      constraints: [],
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return true;
          const htmlRegex = /<[^>]*>/g;
          return !htmlRegex.test(value);
        },
        defaultMessage(validationArguments?: ValidationArguments) {
          return `${validationArguments?.property} should not contain HTML tags`;
        },
      },
    });
  };
}

export function NoSQLInjection(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'noSQLInjection',
      target: object.constructor,
      propertyName,
      constraints: [],
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return true;
          const sqlPatterns = [
            /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|EXEC|ALTER|CREATE|TRUNCATE)\b)/i,
            /(\/\*|\*\/|--|;|'|")/,
            /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
            /(1=1|1 = 1)/i,
          ];
          return !sqlPatterns.some((pattern) => pattern.test(value));
        },
        defaultMessage(validationArguments?: ValidationArguments) {
          return `${validationArguments?.property} contains invalid characters`;
        },
      },
    });
  };
}

@ValidatorConstraint({ name: 'minPasswordLength', async: false })
@Injectable()
export class MinPasswordLengthConstraint implements ValidatorConstraintInterface {
  constructor(@Inject(ConfigService) private configService: ConfigService) {}

  validate(value: string, _validationArguments?: ValidationArguments): boolean {
    const isProduction = this.configService.get('NODE_ENV') === 'production';
    const minLength = isProduction
      ? this.configService.get<number>('PASSWORD_MIN_LENGTH_PROD', 12)
      : this.configService.get<number>('PASSWORD_MIN_LENGTH_DEV', 6);

    return value.length >= minLength;
  }

  defaultMessage(_validationArguments?: ValidationArguments): string {
    const isProduction = this.configService.get('NODE_ENV') === 'production';
    const minLength = isProduction
      ? this.configService.get<number>('PASSWORD_MIN_LENGTH_PROD', 12)
      : this.configService.get<number>('PASSWORD_MIN_LENGTH_DEV', 6);

    return `Password must be at least ${minLength} characters long`;
  }
}

export function MinPasswordLength(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'minPasswordLength',
      target: object.constructor,
      propertyName,
      constraints: [],
      options: validationOptions,
      validator: MinPasswordLengthConstraint,
    });
  };
}
