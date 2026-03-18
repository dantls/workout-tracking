-- CreateTable
CREATE TABLE "UserTrainData" (
    "userId" TEXT NOT NULL,
    "weightInGrams" INTEGER NOT NULL,
    "heightInCentimeters" INTEGER NOT NULL,
    "age" INTEGER NOT NULL,
    "bodyFatPercentage" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "UserTrainData_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "UserTrainData" ADD CONSTRAINT "UserTrainData_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
