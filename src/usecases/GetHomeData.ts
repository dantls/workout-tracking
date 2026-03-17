import { NotFoundError } from "../errors/index.js";
import { WeekDay } from "../generated/prisma/enums.js";
import { prisma } from "../lib/db.js";

interface InputDto {
  userId: string;
  date: string; // YYYY-MM-DD
}

interface ConsistencyDay {
  workoutDayCompleted: boolean;
  workoutDayStarted: boolean;
}

interface OutputDto {
  activeWorkoutPlanId: string;
  todayWorkoutDay: {
    workoutPlanId: string;
    id: string;
    name: string;
    isRest: boolean;
    weekDay: WeekDay;
    estimatedDurationInSeconds: number;
    coverImageUrl?: string | null;
    exercisesCount: number;
  } | null;
  workoutStreak: number;
  consistencyByDay: Record<string, ConsistencyDay>;
}

const JS_DAY_TO_WEEKDAY: Record<number, WeekDay> = {
  0: WeekDay.SUNDAY,
  1: WeekDay.MONDAY,
  2: WeekDay.TUESDAY,
  3: WeekDay.WEDNESDAY,
  4: WeekDay.THURSDAY,
  5: WeekDay.FRIDAY,
  6: WeekDay.SATURDAY,
};

const toDateKey = (date: Date): string => date.toISOString().split("T")[0];

export class GetHomeData {
  async execute(dto: InputDto): Promise<OutputDto> {
    const [year, month, day] = dto.date.split("-").map(Number);
    const dateUTC = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = dateUTC.getUTCDay();

    // Week range: Sunday 00:00:00 UTC → Saturday 23:59:59.999 UTC
    const weekStart = new Date(
      Date.UTC(year, month - 1, day - dayOfWeek, 0, 0, 0, 0),
    );
    const weekEnd = new Date(
      Date.UTC(year, month - 1, day - dayOfWeek + 6, 23, 59, 59, 999),
    );

    // 1. Find active workout plan with day counts
    const workoutPlan = await prisma.workoutPlan.findFirst({
      where: { userId: dto.userId, isActive: true },
      include: {
        workoutDays: {
          include: {
            _count: { select: { exercises: true } },
          },
        },
      },
    });

    if (!workoutPlan) {
      throw new NotFoundError("No active workout plan found");
    }

    // 2. Today's workout day
    const todayWeekDay = JS_DAY_TO_WEEKDAY[dayOfWeek];
    const todayDay =
      workoutPlan.workoutDays.find((d) => d.weekDay === todayWeekDay) ?? null;

    // 3. Weekly sessions for consistencyByDay
    const weekSessions = await prisma.workoutSession.findMany({
      where: {
        startedAt: { gte: weekStart, lte: weekEnd },
        workoutDay: { workoutPlan: { userId: dto.userId } },
      },
    });

    const consistencyByDay: Record<string, ConsistencyDay> = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(
        Date.UTC(
          weekStart.getUTCFullYear(),
          weekStart.getUTCMonth(),
          weekStart.getUTCDate() + i,
        ),
      );
      consistencyByDay[toDateKey(d)] = {
        workoutDayCompleted: false,
        workoutDayStarted: false,
      };
    }

    weekSessions.forEach((session) => {
      const key = toDateKey(session.startedAt);
      if (consistencyByDay[key]) {
        consistencyByDay[key].workoutDayStarted = true;
        if (session.finishedAt) {
          consistencyByDay[key].workoutDayCompleted = true;
        }
      }
    });

    // 4. Streak: consecutive completed plan days going backwards from date
    const streakWindowStart = new Date(
      Date.UTC(year, month - 1, day - 59),
    );
    const completedSessions = await prisma.workoutSession.findMany({
      where: {
        finishedAt: { not: null },
        startedAt: {
          gte: streakWindowStart,
          lte: new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999)),
        },
        workoutDay: { workoutPlan: { userId: dto.userId, isActive: true } },
      },
    });

    const completedDates = new Set(
      completedSessions.map((s) => toDateKey(s.startedAt)),
    );
    const planWeekDays = new Set(workoutPlan.workoutDays.map((d) => d.weekDay));

    let streak = 0;
    let current = new Date(dateUTC);
    for (let i = 0; i < 60; i++) {
      const currentWeekDay = JS_DAY_TO_WEEKDAY[current.getUTCDay()];
      if (planWeekDays.has(currentWeekDay)) {
        if (completedDates.has(toDateKey(current))) {
          streak++;
        } else {
          break;
        }
      }
      current = new Date(
        Date.UTC(
          current.getUTCFullYear(),
          current.getUTCMonth(),
          current.getUTCDate() - 1,
        ),
      );
    }

    return {
      activeWorkoutPlanId: workoutPlan.id,
      todayWorkoutDay: todayDay
        ? {
            workoutPlanId: workoutPlan.id,
            id: todayDay.id,
            name: todayDay.name,
            isRest: todayDay.isRestDay,
            weekDay: todayDay.weekDay,
            estimatedDurationInSeconds: todayDay.estimatedDurationInSeconds,
            coverImageUrl: todayDay.coverImageUrl,
            exercisesCount: todayDay._count.exercises,
          }
        : null,
      workoutStreak: streak,
      consistencyByDay,
    };
  }
}
