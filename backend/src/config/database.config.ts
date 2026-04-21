import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * MongoDB via TypeORM — local dev or MongoDB Atlas / Render.
 * Environment variables:
 * - MONGODB_URI or DATABASE_URL: full Atlas string (mongodb+srv://...)
 * - Otherwise: MONGO_HOST, MONGO_PORT, MONGO_DATABASE (localhost by default)
 * - TYPEORM_SYNC: true | false (default: false in production, true otherwise)
 * - TYPEORM_LOGGING: true to enable SQL logs on dev side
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