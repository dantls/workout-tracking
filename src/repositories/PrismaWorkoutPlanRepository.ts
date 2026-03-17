import { PrismaClient } from "../generated/prisma/client.js";
import {
  CreateWorkoutPlanData,
  WorkoutPlanRepository,
  WorkoutPlanWithDays,
} from "./WorkoutPlanRepository.js";

export class PrismaWorkoutPlanRepository implements WorkoutPlanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByUserId(userId: string) {
    return this.prisma.workoutPlan.findFirst({
      where: { userId, isActive: true },
    });
  }

  async deactivate(id: string): Promise<void> {
    await this.prisma.workoutPlan.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async createWithDaysAndExercises(
    data: CreateWorkoutPlanData,
  ): Promise<WorkoutPlanWithDays> {
    return this.prisma.workoutPlan.create({
      data: {
        name: data.name,
        userId: data.userId,
        isActive: true,
        workoutDays: {
          create: data.workoutDays.map((day) => ({
            name: day.name,
            coverImageUrl: day.coverImageUrl,
            weekDay: day.weekDay,
            isRestDay: day.isRestDay,
            estimatedDurationInSeconds: day.estimatedDurationInSeconds,
            exercises: {
              create: day.exercises.map((exercise) => ({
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
      include: {
        workoutDays: {
          include: {
            exercises: true,
          },
        },
      },
    });
  }
}
