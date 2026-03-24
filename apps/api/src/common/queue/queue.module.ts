import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { QueueConfigService } from './queue.config';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      useClass: QueueConfigService,
    }),
  ],
  providers: [QueueConfigService],
  exports: [BullModule],
})
export class QueueModule {}
