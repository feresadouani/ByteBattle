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
