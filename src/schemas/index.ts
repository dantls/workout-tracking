import z from "zod";

import { WeekDay } from "../generated/prisma/enums.js";

export const ErrorSchema = z.object({
  error: z.string(),
  code: z.string(),
});

export const ValidationErrorSchema = z.object({
  error: z.literal("Validation Error"),
  code: z.literal("FST_ERR_VALIDATION"),
  details: z.array(
    z.object({
      code: z.string(),
      message: z.string(),
      path: z.array(z.string()),
    }),
  ),
});

export const StartWorkoutSessionResponseSchema = z.object({
  userWorkoutSessionId: z.uuid(),
});

export const UpdateWorkoutSessionBodySchema = z.object({
  completedAt: z.iso.datetime(),
});

export const UpdateWorkoutSessionResponseSchema = z.object({
  id: z.uuid(),
  completedAt: z.iso.datetime(),
  startedAt: z.iso.datetime(),
});

export const HomeResponseSchema = z.object({
  activeWorkoutPlanId: z.string(),
  todayWorkoutDay: z
    .object({
      workoutPlanId: z.string(),
      id: z.string(),
      name: z.string(),
      isRest: z.boolean(),
      weekDay: z.nativeEnum(WeekDay),
      estimatedDurationInSeconds: z.number(),
      coverImageUrl: z.string().nullable().optional(),
      exercisesCount: z.number(),
    })
    .nullable(),
  workoutStreak: z.number(),
  consistencyByDay: z.record(
    z.string(),
    z.object({
      workoutDayCompleted: z.boolean(),
      workoutDayStarted: z.boolean(),
    }),
  ),
});

export const WorkoutPlanSchema = z.object({
        id: z.uuid(),
        name: z.string().trim().min(1),
        workoutDays: z.array(
          z.object({
            name: z.string().trim().min(1),
            coverImageUrl: z.string().optional().nullable(),
            weekDay: z.nativeEnum(WeekDay),
            isRestDay: z.boolean().default(false),
            estimatedDurationInSeconds: z.number().min(1),
            exercises: z.array(
              z.object({
                name: z.string().trim(),
                order: z.number().min(0),
                sets: z.number().min(1),
                reps: z.number().min(1),
                restTimeInSeconds: z.number().min(0),
              }),
            ),
          }),
        ),
      });