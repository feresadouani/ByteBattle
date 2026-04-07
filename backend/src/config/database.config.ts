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
  const mongoUri =
    process.env.MONGODB_URI?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    '';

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

  if (mongoUri) {
    return {
      type: 'mongodb',
      url: mongoUri,
      entities,
      synchronize,
      logging,
    };
  }

  return {
    type: 'mongodb',
    host: process.env.MONGO_HOST ?? 'localhost',
    port: parseInt(process.env.MONGO_PORT ?? '27017', 10),
    database: process.env.MONGO_DATABASE ?? 'LeagueOfCodes',
    entities,
    synchronize,
    logging,
  };
}
