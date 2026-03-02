import "dotenv/config";

import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider,
} from "fastify-type-provider-zod";
import { z } from "zod";

const app = Fastify({
  logger: true,
}).withTypeProvider<ZodTypeProvider>();

app.setValidatorCompiler(validatorCompiler);
app.setSerializerCompiler(serializerCompiler);

app.get(
  "/hello",
  {
    schema: {
      querystring: z.object({
        name: z.string().min(1),
      }),
      response: {
        200: z.object({
          message: z.string(),
        }),
      },
    },
  },
  async (request) => {
    const { name } = request.query;

    return { message: `Hello, ${name}!` };
  },
);

try {
  await app.listen({ port: Number(process.env.PORT) || 3000 });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
