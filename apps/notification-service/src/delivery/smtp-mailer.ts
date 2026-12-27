import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { Mailer, type Email } from './mailer.js';

const TIMEOUT_MS = 5000;

@Injectable()
export class SmtpMailer extends Mailer {
  private readonly transport;
  private readonly from: string;

  constructor(config: ConfigService) {
    super();
    this.from = config.get('MAIL_FROM', 'Tickets <no-reply@tickets.local>');
    this.transport = createTransport({
      host: config.get('SMTP_HOST', 'localhost'),
      port: Number(config.get('SMTP_PORT', 1025)),
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  async send(email: Email) {
    await this.transport.sendMail({ from: this.from, ...email });
  }
}
