import { Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose';

/** Seam for validating a bearer token; tests replace it with a fake. */
export abstract class TokenVerifier {
  abstract verify(token: string): Promise<JWTPayload>;
}

/** Validates Okta-issued JWTs against the issuer's JWKS (ADR-0010). */
@Injectable()
export class OktaTokenVerifier extends TokenVerifier {
  private jwks?: ReturnType<typeof createRemoteJWKSet>;

  async verify(token: string): Promise<JWTPayload> {
    const issuer = process.env.OKTA_ISSUER!;
    this.jwks ??= createRemoteJWKSet(new URL(`${issuer.replace(/\/$/, '')}/v1/keys`));
    const { payload } = await jwtVerify(token, this.jwks, {
      issuer,
      audience: process.env.OKTA_AUDIENCE,
    });
    return payload;
  }
}
