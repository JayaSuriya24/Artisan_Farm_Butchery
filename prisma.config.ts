import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7 moved connection URLs out of schema.prisma and into this file.
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
    shadowDatabaseUrl: env("SHADOW_DATABASE_URL"),
  },
  migrations: {
    seed: "tsx prisma/seed/index.ts",
  },
});
