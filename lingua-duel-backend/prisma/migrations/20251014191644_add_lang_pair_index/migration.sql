/*
  Warnings:

  - A unique constraint covering the columns `[langFrom,langTo,textFrom,textToCorrect]` on the table `Word` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "public"."Word_textFrom_textToCorrect_key";

-- CreateIndex
CREATE INDEX "by_lang_pair" ON "Word"("langFrom", "langTo");

-- CreateIndex
CREATE UNIQUE INDEX "Word_langFrom_langTo_textFrom_textToCorrect_key" ON "Word"("langFrom", "langTo", "textFrom", "textToCorrect");
