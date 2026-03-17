import { WeekDay } from "../generated/prisma/enums.js";

export interface CreateWorkoutPlanData {
  name: string;
  userId: string;
  workoutDays: Array<{
    name: string;
    coverImageUrl?: string | null;
    weekDay: WeekDay;
    isRestDay: boolean;
    estimatedDurationInSeconds: number;
    exercises: Array<{
      name: string;
      order: number;
      sets: number;
      reps: number;
      restTimeInSeconds: number;
    }>;
  }>;
}

export interface WorkoutPlanWithDays {
  id: string;
  name: string;
  isActive: boolean;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  workoutDays: Array<{
    id: string;
    name: string;
    coverImageUrl: string | null;
    weekDay: WeekDay;
    isRestDay: boolean;
    estimatedDurationInSeconds: number;
    exercises: Array<{
      id: string;
      name: string;
      order: number;
      sets: number;
      reps: number;
      restTimeInSeconds: number;
    }>;
  }>;
}

export interface WorkoutPlanRepository {
  findActiveByUserId(userId: string): Promise<{ id: string } | null>;
  deactivate(id: string): Promise<void>;
  createWithDaysAndExercises(
    data: CreateWorkoutPlanData,
  ): Promise<WorkoutPlanWithDays>;
}
