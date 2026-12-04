-- Логотип эмитента (файл в /uploads, меняется в админке) и адрес официального сайта.
ALTER TABLE "issuers" ADD COLUMN "logo" TEXT NOT NULL DEFAULT '';
ALTER TABLE "issuers" ADD COLUMN "website" TEXT NOT NULL DEFAULT '';
