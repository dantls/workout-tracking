import { openai } from "@ai-sdk/openai";
import { convertToModelMessages, stepCountIs, streamText, tool, UIMessage } from "ai";
import { fromNodeHeaders } from "better-auth/node";
import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";

import { PERSONAL_TRAINER_PROMPT } from "../ai/prompts/personal-trainer.js";
import { WeekDay } from "../generated/prisma/enums.js";
import { auth } from "../lib/auth.js";
import { prisma } from "../lib/db.js";
import { PrismaWorkoutPlanRepository } from "../repositories/PrismaWorkoutPlanRepository.js";
import { CreateWorkoutPlan } from "../usecases/CreateWorkoutPlan.js";
import { GetUserTrainData } from "../usecases/GetUserTrainData.js";
import { GetWorkoutPlans } from "../usecases/GetWorkoutPlans.js";
import { UpsertUserTrainData } from "../usecases/UpsertUserTrainData.js";

const workoutPlanRepository = new PrismaWorkoutPlanRepository(prisma);

export async function aiRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/ai",
    schema: {
      tags: ["AI"],
      summary: "Chat with the personal trainer AI",
      body: z.object({
        messages: z.array(z.custom<UIMessage>()),
      }),
    },
    async handler(request, reply) {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(request.headers),
      });

      if (!session) {
        return reply.status(401).send({ error: "Unauthorized", code: "UNAUTHORIZED" });
      }

      const userId = session.user.id;
      const { messages } = request.body;

      const result = streamText({
        model: openai("gpt-4o-mini"),
        system: PERSONAL_TRAINER_PROMPT,
        tools: {
          getUserTrainData: tool({
            description: "Retrieves the authenticated user's current physical training data. Must be called before every interaction.",
            inputSchema: z.object({}),
            execute: async () => {
              const getUserTrainData = new GetUserTrainData();
              return getUserTrainData.execute({ userId });
            },
          }),

          updateUserTrainData: tool({
            description: "Creates or updates the user's physical training data.",
            inputSchema: z.object({
              weightInGrams: z.number().describe("User weight in grams"),
              heightInCentimeters: z.number().describe("User height in centimeters"),
              age: z.number().describe("User age in years"),
              bodyFatPercentage: z.number().int().describe("Body fat percentage as a whole number, e.g. 20 for 20%"),
            }),
            execute: async ({ weightInGrams, heightInCentimeters, age, bodyFatPercentage }) => {
              const upsertUserTrainData = new UpsertUserTrainData();
              return upsertUserTrainData.execute({ userId, weightInGrams, heightInCentimeters, age, bodyFatPercentage });
            },
          }),

          getWorkoutPlans: tool({
            description: "Retrieves all workout plans for the authenticated user.",
            inputSchema: z.object({}),
            execute: async () => {
              const getWorkoutPlans = new GetWorkoutPlans();
              return getWorkoutPlans.execute({ userId });
            },
          }),

          createWorkoutPlan: tool({
            description: "Creates a new workout plan with exactly 7 days (Monday to Sunday) including exercises and cover images.",
            inputSchema: z.object({
              name: z.string().describe("The name of the workout plan"),
              workoutDays: z.array(
                z.object({
                  name: z.string().describe("Descriptive name of the day (e.g. 'Push A - Chest and Triceps')"),
                  weekDay: z.nativeEnum(WeekDay).describe("Day of the week"),
                  isRestDay: z.boolean().describe("True for rest days"),
                  estimatedDurationInSeconds: z.number().describe("Estimated duration in seconds (0 for rest days)"),
                  coverImageUrl: z.string().url().describe("Cover image URL based on the muscle focus of the day"),
                  exercises: z.array(
                    z.object({
                      name: z.string().describe("Exercise name"),
                      order: z.number().describe("Order in the workout"),
                      sets: z.number().describe("Number of sets"),
                      reps: z.number().describe("Number of reps per set"),
                      restTimeInSeconds: z.number().describe("Rest time between sets in seconds"),
                    }),
                  ),
                }),
              ),
            }),
            execute: async ({ name, workoutDays }) => {
              const createWorkoutPlan = new CreateWorkoutPlan(workoutPlanRepository);
              return createWorkoutPlan.execute({ userId, name, workoutDays });
            },
          }),
        },
        stopWhen: stepCountIs(5),
        messages: await convertToModelMessages(messages),
      });

      const response = result.toUIMessageStreamResponse();
      reply.status(response.status);
      response.headers.forEach((value, key) => reply.header(key, value));
      return reply.send(response.body);
    },
  });
}
