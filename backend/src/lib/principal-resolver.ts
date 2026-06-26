import { eq } from 'drizzle-orm';
import { db, schema } from '../db';
import { readAuthingProfile } from './authing';
import type { AuthingTokenClaims, UserPrincipal } from './principals';

async function findIdentity(authingSubject: string) {
  const [identity] = await db
    .select({
      id: schema.externalIdentities.id,
      userId: schema.externalIdentities.userId,
      authingSubject: schema.externalIdentities.authingSubject,
      displayName: schema.users.displayName,
      avatarUrl: schema.users.avatarUrl,
    })
    .from(schema.externalIdentities)
    .innerJoin(schema.users, eq(schema.externalIdentities.userId, schema.users.id))
    .where(eq(schema.externalIdentities.authingSubject, authingSubject))
    .limit(1);

  return identity;
}

function toUserPrincipal(identity: NonNullable<Awaited<ReturnType<typeof findIdentity>>>): UserPrincipal {
  return {
    type: 'user',
    userId: identity.userId,
    authingSubject: identity.authingSubject,
    externalIdentityId: identity.id,
    displayName: identity.displayName,
    avatarUrl: identity.avatarUrl,
  };
}

export async function resolveUserPrincipal(claims: AuthingTokenClaims): Promise<UserPrincipal> {
  const existingIdentity = await findIdentity(claims.sub);

  if (existingIdentity) {
    return toUserPrincipal(existingIdentity);
  }

  const profile = readAuthingProfile(claims);

  try {
    const createdIdentity = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(schema.users)
        .values({
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
        })
        .returning({
          id: schema.users.id,
          displayName: schema.users.displayName,
          avatarUrl: schema.users.avatarUrl,
        });

      const [identity] = await tx
        .insert(schema.externalIdentities)
        .values({
          userId: user.id,
          provider: 'authing',
          providerSubject: claims.sub,
          authingSubject: claims.sub,
        })
        .returning({
          id: schema.externalIdentities.id,
          userId: schema.externalIdentities.userId,
          authingSubject: schema.externalIdentities.authingSubject,
        });

      return {
        ...identity,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      };
    });

    return toUserPrincipal(createdIdentity);
  } catch (error) {
    const concurrentIdentity = await findIdentity(claims.sub);

    if (concurrentIdentity) {
      return toUserPrincipal(concurrentIdentity);
    }

    throw error;
  }
}
