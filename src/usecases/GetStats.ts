import { prisma } from "../lib/db.js";

interface InputDto {
  userId: string;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

interface ConsistencyDay {
  workoutDayCompleted: boolean;
  workoutDayStarted: boolean;
}

interface OutputDto {
  workoutStreak: number;
  consistencyByDay: Record<string, ConsistencyDay>;
  completedWorkoutsCount: number;
  conclusionRate: number;
  totalTimeInSeconds: number;
}

const toDateKey = (date: Date): string => date.toISOString().split("T")[0];

const parseUTCDate = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

export class GetStats {
  async execute(dto: InputDto): Promise<OutputDto> {
    const fromDate = parseUTCDate(dto.from);
    const toDateRaw = parseUTCDate(dto.to);
    const toDate = new Date(
      Date.UTC(
        toDateRaw.getUTCFullYear(),
        toDateRaw.getUTCMonth(),
        toDateRaw.getUTCDate(),
        23,
        59,
        59,
        999,
      ),
    );

    const sessions = await prisma.workoutSession.findMany({
      where: {
        startedAt: { gte: fromDate, lte: toDate },
        workoutDay: { workoutPlan: { userId: dto.userId } },
      },
    });

    const totalSessions = sessions.length;

    // consistencyByDay — only days with at least one session
    const consistencyByDay: Record<string, ConsistencyDay> = {};
    sessions.forEach((session) => {
      const key = toDateKey(session.startedAt);
      if (!consistencyByDay[key]) {
        consistencyByDay[key] = {
          workoutDayCompleted: false,
          workoutDayStarted: true,
        };
      }
      if (session.finishedAt) {
        consistencyByDay[key].workoutDayCompleted = true;
      }
    });

    // completedWorkoutsCount
    const completedSessions = sessions.filter((s) => s.finishedAt !== null);
    const completedWorkoutsCount = completedSessions.length;

    // conclusionRate
    const conclusionRate =
      totalSessions === 0 ? 0 : completedWorkoutsCount / totalSessions;

    // totalTimeInSeconds
    const totalTimeInSeconds = completedSessions.reduce((acc, session) => {
      const diff =
        (session.finishedAt!.getTime() - session.startedAt.getTime()) / 1000;
      return acc + diff;
    }, 0);

    // workoutStreak — consecutive days going backwards from `to` with at least one completed session
    const completedDates = new Set(
      completedSessions.map((s) => toDateKey(s.startedAt)),
    );

    let streak = 0;
    let current = new Date(
      Date.UTC(
        toDateRaw.getUTCFullYear(),
        toDateRaw.getUTCMonth(),
        toDateRaw.getUTCDate(),
      ),
    );

    while (current >= fromDate) {
      const key = toDateKey(current);
      if (completedDates.has(key)) {
        streak++;
      } else {
        break;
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
      workoutStreak: streak,
      consistencyByDay,
      completedWorkoutsCount,
      conclusionRate,
      totalTimeInSeconds,
    };
  }
}
