import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AccessTokenVerifier } from './services/access-token.verifier.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        publicKey: Buffer.from(
          config.getOrThrow<string>('JWT_PUBLIC_KEY'),
          'base64',
        ).toString(),
        verifyOptions: { algorithms: ['RS256'] },
      }),
    }),
  ],
  providers: [AccessTokenVerifier, JwtAuthGuard, OptionalJwtAuthGuard],
  exports: [AccessTokenVerifier, JwtAuthGuard, OptionalJwtAuthGuard],
})
export class JwtAuthModule {}
