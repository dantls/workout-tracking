import "dotenv/config";

import fastifyCors from "@fastify/cors";
import fastifySwagger from "@fastify/swagger";
import fastifyApiReference from "@scalar/fastify-api-reference";
import Fastify from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider,
} from "fastify-type-provider-zod";

import { aiRoutes } from "./routes/ai.js";
import { authRoutes } from "./routes/authRoutes.js";
import { homeRoutes } from "./routes/homeRoutes.js";
import { meRoutes } from "./routes/me.js";
import { statsRoutes } from "./routes/stats.js";
import { workoutPlanRoutes } from "./routes/workoutPlanRoutes.js";

const app = Fastify({
  logger: true,
}).withTypeProvider<ZodTypeProvider>();

app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

app.setErrorHandler((error, _request, reply) => {
  if (hasZodFastifySchemaValidationErrors(error)) {
    return reply.status(400).send({
      error: "Validation Error",
      code: "FST_ERR_VALIDATION",
      details: error.validation.map((v) => ({
        code: v.keyword,
        message: v.message || "Invalid value",
        path: v.instancePath.split("/").filter(Boolean),
      })),
    });
  }

  const err = error as Error & { statusCode?: number; code?: string };
  const statusCode = err.statusCode ?? 500;

  if (statusCode >= 500) {
    app.log.error(error);
  }

  return reply.status(statusCode).send({
    error: statusCode >= 500 ? "Internal Server Error" : err.message,
    code: err.code ?? "INTERNAL_SERVER_ERROR",
  });
});

await app.register(fastifyCors, {
  origin: process.env.CORS_ORIGIN?.split(",") ?? ["http://localhost:3000"],
  credentials: true,
});

await app.register(fastifySwagger, {
  openapi: {
    info: {
      title: "Bootcamp Workout API",
      description: "Workout planning API",
      version: "1.0.0",
    },
  },
  transform: jsonSchemaTransform,
});

await app.register(fastifyApiReference, {
  routePrefix: "/docs",
  configuration: {
    sources: [
      {
        title: "Bootcamp Workout",
        slug: "workout-api",
        url: "/swagger.json",
      },
      {
        title: "Auth API",
        slug: "auth-api",
        url: "/api/auth/open-api/generate-schema",
      },
    ],
  },
});

app.get("/swagger.json", { schema: { hide: true } }, async () => app.swagger());

await app.register(authRoutes);
await app.register(workoutPlanRoutes);
await app.register(homeRoutes);
await app.register(statsRoutes, { prefix: "/stats" });
await app.register(meRoutes);
await app.register(aiRoutes);

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST ?? "0.0.0.0";

try {
  await app.listen({ port, host });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
