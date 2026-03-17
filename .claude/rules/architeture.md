Git
ALWAYS use Conventional Commits for commit messages. Example: feat: add start workout session endpoint, fix: workout plan validation, docs: update architecture rules.
NEVER commit without explicit permission from the user. Always wait for the user to ask you to commit.

Fastify: API Routes
ALWAYS follow REST principles when creating routes. Example: GET /workout-plans, GET /workout-plans/:id/days.
ALWAYS create route files in @src/routes.
ALWAYS use fastify-type-provider-zod to define request and response schemas for a route.
ALWAYS use Zod v4, NEVER use Zod v3.
ALWAYS create schemas for create and update operations inside @src/schemas/index.ts.
ALWAYS use z.enum(WeekDay) imported from ../generated/prisma/enums.js to type weekday fields in schemas. NEVER use z.string() to represent WeekDay.
ALWAYS use @src/schemas/index.ts to type error responses.
A route MUST NEVER contain business logic, only data validation (with Zod) and authentication (if needed).
When a route needs to be protected (accessible only by authenticated users), ALWAYS use auth.api.getSession (@src/lib/auth.ts) to retrieve the user session.
A route MUST ALWAYS instantiate and call a use case.
ALWAYS handle errors thrown by the use case.
ALWAYS include tags and summary in the route schema for Swagger/OpenAPI documentation.
Tags must follow the convention below — use exactly these values:
- Routes related to workout plans → tags: ["Workout Plan"]
- Routes related to workout sessions → tags: ["Workout Session"]
- Routes related to workout days → tags: ["Workout Day"]
Example:
import { fromNodeHeaders } from "better-auth/node";
import { FastifyInstance } from "fastify";
import { ZodTypeProvider } from "fastify-type-provider-zod";

import { NotFoundError } from "../errors/index.js";
import { auth } from "../lib/auth.js";
import { ErrorSchema, WorkoutPlanSchema } from "../schemas/index.js";
import { CreateWorkoutPlan } from "../usecases/CreateWorkoutPlan.js";

export const workoutPlanRoutes = async (app: FastifyInstance) => {
  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/",
    schema: {
      tags: ["Workout Plan"],
      summary: "Create a workout plan",
      body: WorkoutPlanSchema.omit({ id: true }),
      response: {
        201: WorkoutPlanSchema,
        400: ErrorSchema,
        401: ErrorSchema,
        404: ErrorSchema,
        500: ErrorSchema,
      },
    },
    handler: async (request, reply) => {
      try {
        const session = await auth.api.getSession({
          headers: fromNodeHeaders(request.headers),
        });
        if (!session) {
          return reply.status(401).send({
            error: "Unauthorized",
            code: "UNAUTHORIZED",
          });
        }
        const createWorkoutPlan = new CreateWorkoutPlan();
        const result = await createWorkoutPlan.execute({
          userId: session.user.id,
          name: request.body.name,
          workoutDays: request.body.workoutDays,
        });
        return reply.status(201).send(result);
      } catch (error) {
        app.log.error(error);
        if (error instanceof NotFoundError) {
          return reply.status(404).send({
            error: error.message,
            code: "NOT_FOUND_ERROR",
          });
        }
        return reply.status(500).send({
          error: "Internal server error",
          code: "INTERNAL_SERVER_ERROR",
        });
      }
    },
  });
};

Database
ALWAYS use `@db.Timestamptz()` for all `DateTime` fields in Prisma schemas. This ensures timezone-aware storage in PostgreSQL and consistent date handling across the application.

Use Cases
All business logic must be concentrated inside a use case.
All use cases must be created in @src/usecases.
All use cases must be classes with an execute method.
All use cases must be named with verbs.
When a use case receives a parameter, it MUST ALWAYS be a DTO (InputDto), which is an interface defined in the same file.
The return of a use case MUST ALWAYS be typed with an OutputDto interface, defined in the same file. The use case must map the database result to the OutputDto, NEVER returning the Prisma model directly. This ensures decoupling between the business layer and the database.
When needing to interact with the database, a use case MUST ALWAYS call Prisma directly, not a repository.
NEVER handle errors inside use cases. Error handling (with try/catch) is always done in the route @src/routes.
When a use case throws an exception, it MUST ALWAYS throw a custom error. These errors live in @src/errors/index.ts. If a needed error does not exist, create it.
Example:
import { NotFoundError } from "../errors/index.js";
import { WeekDay } from "../generated/prisma/enums.js";
import { prisma } from "../lib/db.js";

// Data Transfer Object
interface InputDto {
  userId: string;
  name: string;
  workoutDays: Array<{
    name: string;
    weekDay: WeekDay;
    isRest: boolean;
    estimatedDurationInSeconds: number;
    exercises: Array<{
      order: number;
      name: string;
      sets: number;
      reps: number;
      restTimeInSeconds: number;
    }>;
  }>;
}

interface OutputDto {
  id: string;
  name: string;
  workoutDays: Array<{
    name: string;
    weekDay: WeekDay;
    isRest: boolean;
    estimatedDurationInSeconds: number;
    exercises: Array<{
      order: number;
      name: string;
      sets: number;
      reps: number;
      restTimeInSeconds: number;
    }>;
  }>;
}

export class CreateWorkoutPlan {
  async execute(dto: InputDto): Promise<OutputDto> {
    const existingWorkoutPlan = await prisma.workoutPlan.findFirst({
      where: {
        isActive: true,
      },
    });
    // Transaction - Atomicity
    return prisma.$transaction(async (tx) => {
      if (existingWorkoutPlan) {
        await tx.workoutPlan.update({
          where: { id: existingWorkoutPlan.id },
          data: { isActive: false },
        });
      }
      const workoutPlan = await tx.workoutPlan.create({
        data: {
          id: crypto.randomUUID(),
          name: dto.name,
          userId: dto.userId,
          isActive: true,
          workoutDays: {
            create: dto.workoutDays.map((workoutDay) => ({
              name: workoutDay.name,
              weekDay: workoutDay.weekDay,
              isRest: workoutDay.isRest,
              estimatedDurationInSeconds: workoutDay.estimatedDurationInSeconds,
              exercises: {
                create: workoutDay.exercises.map((exercise) => ({
                  name: exercise.name,
                  order: exercise.order,
                  sets: exercise.sets,
                  reps: exercise.reps,
                  restTimeInSeconds: exercise.restTimeInSeconds,
                })),
              },
            })),
          },
        },
      });
      const result = await tx.workoutPlan.findUnique({
        where: { id: workoutPlan.id },
        include: {
          workoutDays: {
            include: {
              exercises: true,
            },
          },
        },
      });
      if (!result) {
        throw new NotFoundError("Workout plan not found");
      }
      return {
        id: result.id,
        name: result.name,
        workoutDays: result.workoutDays.map((day) => ({
          name: day.name,
          weekDay: day.weekDay,
          isRest: day.isRest,
          estimatedDurationInSeconds: day.estimatedDurationInSeconds,
          exercises: day.exercises.map((exercise) => ({
            order: exercise.order,
            name: exercise.name,
            sets: exercise.sets,
            reps: exercise.reps,
            restTimeInSeconds: exercise.restTimeInSeconds,
          })),
        })),
      };
    });
  }
}
