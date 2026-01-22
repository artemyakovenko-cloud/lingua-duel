/*
  Warnings:

  - You are about to drop the column `rounds` on the `Game` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Game" DROP COLUMN "rounds",
ADD COLUMN     "botCorrectCount" INTEGER NOT NULL DEFAULT 0;
