import { Module } from '@nestjs/common';
import { Mailer } from './mailer.js';
import { NotificationSenderService } from './notification-sender.service.js';
import { SmtpMailer } from './smtp-mailer.js';

@Module({
  providers: [
    { provide: Mailer, useClass: SmtpMailer },
    NotificationSenderService,
  ],
})
export class DeliveryModule {}
