/*
  Warnings:

  - The `level` column on the `Word` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `level` on the `Game` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "CEFRLevel" AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');

-- AlterTable
ALTER TABLE "Game" DROP COLUMN "level",
ADD COLUMN     "level" "CEFRLevel" NOT NULL,
ALTER COLUMN "startedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "finishedAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3),
ALTER COLUMN "updatedAt" DROP DEFAULT,
ALTER COLUMN "updatedAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Word" DROP COLUMN "level",
ADD COLUMN     "level" "CEFRLevel" NOT NULL DEFAULT 'B1';

-- CreateIndex
CREATE INDEX "by_lang_pair_level" ON "Word"("langFrom", "langTo", "level");

-- AddForeignKey
ALTER TABLE "Game" ADD CONSTRAINT "Game_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
