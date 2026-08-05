process.env.DATABASE_URL ??= "postgresql://skillsync:skillsync@localhost:5432/skillsync_test?schema=public";
process.env.JWT_SECRET ??= "test-secret-at-least-32-characters-long";
process.env.CORS_ORIGIN ??= "http://localhost:5173";
process.env.PORT ??= "4001";
