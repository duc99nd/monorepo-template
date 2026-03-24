import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';

@Processor('mail')
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  async process(job: Job<unknown, unknown, string>): Promise<void> {
    this.logger.log(`Processing job ${job.id} of type ${job.name}`);
    this.logger.debug('Job data:', job.data);

    // Simulate email sending
    await new Promise((resolve) => setTimeout(resolve, 1000));
    this.logger.log(`Job ${job.id} completed`);
  }
}
