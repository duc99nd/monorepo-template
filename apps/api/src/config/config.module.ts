import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { envSchema } from './env.schema';

class EnvironmentConfigurationError extends Error {
  constructor(
    message: string,
    public readonly validationErrors: unknown
  ) {
    super(message);
    this.name = 'EnvironmentConfigurationError';
  }
}

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      validate: (config) => {
        const result = envSchema.safeParse(config);
        if (!result.success) {
          const formattedErrors = result.error.format();
          // Log detailed errors to stderr for debugging
          process.stderr.write('❌ Invalid environment variables:\n');
          process.stderr.write(`${JSON.stringify(formattedErrors, null, 2)}\n`);

          throw new EnvironmentConfigurationError(
            'Invalid environment configuration. Check the logs above for details.',
            formattedErrors
          );
        }
        return result.data;
      },
    }),
  ],
})
export class AppConfigModule {}
