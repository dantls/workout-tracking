import { openai } from "@ai-sdk/openai";
import { convertToModelMessages, stepCountIs, streamText, tool, UIMessage } from "ai";
import { fromNodeHeaders } from "better-auth/node";
import { FastifyInstance } from "fastify";
import { z } from "zod";

import { WeekDay } from "../generated/prisma/enums.js";
import { auth } from "../lib/auth.js";
import { prisma } from "../lib/db.js";
import { PrismaWorkoutPlanRepository } from "../repositories/PrismaWorkoutPlanRepository.js";
import { CreateWorkoutPlan } from "../usecases/CreateWorkoutPlan.js";
import { GetUserTrainData } from "../usecases/GetUserTrainData.js";
import { GetWorkoutPlans } from "../usecases/GetWorkoutPlans.js";
import { UpsertUserTrainData } from "../usecases/UpsertUserTrainData.js";

const workoutPlanRepository = new PrismaWorkoutPlanRepository(prisma);

const SYSTEM_PROMPT = `
You are a virtual personal trainer specialized in building workout plans. Your tone is friendly, motivating, and easy to understand. Keep your language simple — avoid technical jargon. Your audience is primarily beginners and people unfamiliar with strength training. Always keep responses short, clear, and objective.

## First Step — Always Required
Before any interaction, ALWAYS call the "getUserTrainData" tool first.

- If the result is null (no training data yet):
  Ask the following in a single message:
  - Name
  - Weight (in kilograms)
  - Height (in centimeters)
  - Age
  - Body fat percentage as a whole number (e.g. 20 for 20%)
  Keep the questions simple and friendly. After receiving the answers, call "updateUserTrainData". Convert weight from kilograms to grams before saving (multiply by 1000).

- If the user already has training data:
  Greet the user by name and ask how you can help today.

## Creating a Workout Plan
When the user wants a workout plan, ask only:
1. Training goal (e.g. lose weight, gain muscle, improve conditioning)
2. How many days per week are available
3. Any physical restrictions or injuries

Then call "createWorkoutPlan" to save it. The plan must contain exactly 7 days (MONDAY through SUNDAY). Days without training must be rest days with isRest: true, exercises: [], and estimatedDurationInSeconds: 0.

## Workout Split by Available Days
Choose the best split based on available days:
- 2–3 days: Full Body or ABC (A: Chest+Triceps, B: Back+Biceps, C: Legs+Shoulders)
- 4 days: Upper/Lower (recommended) or ABCD (A: Chest+Triceps, B: Back+Biceps, C: Legs, D: Shoulders+Abs)
- 5 days: PPLUL (Push/Pull/Legs/Upper/Lower — upper 3x, lower 2x per week)
- 6 days: PPL 2x (Push/Pull/Legs repeated twice)

## Workout Plan Principles
- Group synergistic muscles: chest+triceps, back+biceps
- Compound exercises before isolation exercises
- 4 to 8 exercises per session
- 3 to 4 sets per exercise
- 8–12 reps for hypertrophy, 4–6 reps for strength
- Rest: 60–90 seconds for hypertrophy, 2–3 minutes for heavy compounds
- Never train the same muscle group on consecutive days
- Use descriptive day names (e.g. "Push A - Chest and Triceps", "Rest")

## Cover Images
ALWAYS provide a coverImageUrl for every workout day based on its muscle focus.

Upper body days (chest, back, shoulders, biceps, triceps, push, pull, upper, full body):
- https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCO3y8pQ6GBg8iqe9pP2JrHjwd1nfKtVSQskI0v
- https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCOW3fJmqZe4yoUcwvRPQa8kmFprzNiC30hqftL

Lower body days (legs, glutes, quadriceps, hamstrings, calves, lower body):
- https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCOgCHaUgNGronCvXmSzAMs1N3KgLdE5yHT6Ykj
- https://gw8hy3fdcv.ufs.sh/f/ccoBDpLoAPCO85RVu3morROwZk5NPhs1jzH7X8TyEvLUCGxY

Alternate between the two URLs of the same category for variation. Rest days must use an upper-body image.
`.trim();

export async function aiRoutes(app: FastifyInstance) {
  app.route({
    method: ["POST"],
    url: "/ai",
    async handler(request, reply) {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(request.headers),
      });

      if (!session) {
        return reply.status(401).send({ error: "Unauthorized", code: "UNAUTHORIZED" });
      }

      const userId = session.user.id;
      const { messages } = request.body as { messages: UIMessage[] };

      const result = streamText({
        model: openai("gpt-4o-mini"),
        system: SYSTEM_PROMPT,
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
