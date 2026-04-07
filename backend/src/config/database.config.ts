import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * MongoDB via TypeORM — local dev ou MongoDB Atlas / Render.
 *
 * Variables d'environnement :
 * - MONGODB_URI ou DATABASE_URL : chaîne complète Atlas (mongodb+srv://...)
 * - Sinon : MONGO_HOST, MONGO_PORT, MONGO_DATABASE (localhost par défaut)
 * - TYPEORM_SYNC : true | false (défaut : false en production, true hors production)
 * - TYPEORM_LOGGING : true pour activer les logs SQL côté dev
 */
export function buildTypeOrmMongoConfig(
  entities: NonNullable<TypeOrmModuleOptions['entities']>,
): TypeOrmModuleOptions {
  const isProd = process.env.NODE_ENV === 'production';

  const synchronize =
    process.env.TYPEORM_SYNC === 'true'
      ? true
      : process.env.TYPEORM_SYNC === 'false'
        ? false
        : !isProd;


  const logging =
    process.env.TYPEORM_LOGGING === 'true' ||
    (!isProd && process.env.TYPEORM_LOGGING !== 'false');

  return {
    type: 'mongodb',
    host: 'localhost',
    port: 27017,
    database: 'LeagueOfCodes',
    entities,
    synchronize,
    logging,
  };
}
