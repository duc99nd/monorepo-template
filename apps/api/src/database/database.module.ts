import { PrismaClient } from '@monorepo/database';
import { Global, Module, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

@Global()
@Module({
  providers: [
    {
      provide: PrismaClient,
      useClass: PrismaClient,
    },
  ],
  exports: [PrismaClient],
})
export class DatabaseModule extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
