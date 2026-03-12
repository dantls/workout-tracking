import { WeekDay } from "../generated/prisma/enums.js";
import { WorkoutPlanRepository } from "../repositories/WorkoutPlanRepository.js";

interface InputDto {
  userId: string;
  name: string;
  workoutDays: Array<{
    name: string;
    weekDay: WeekDay;
    isRestDay: boolean;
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
  constructor(private readonly workoutPlanRepository: WorkoutPlanRepository) {}

  async execute(dto: InputDto) {
    const existingWorkoutPlan =
      await this.workoutPlanRepository.findActiveByUserId(dto.userId);

    if (existingWorkoutPlan) {
      await this.workoutPlanRepository.deactivate(existingWorkoutPlan.id);
    }

    const result = await this.workoutPlanRepository.createWithDaysAndExercises({
      name: dto.name,
      userId: dto.userId,
      workoutDays: dto.workoutDays,
    });

    return result;
  }
}
