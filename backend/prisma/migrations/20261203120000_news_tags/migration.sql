-- Теги новостей: фиксированный список (админка «Теги новостей») и теги у каждой новости.
ALTER TABLE "news" ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
CREATE INDEX "news_tags_gin_idx" ON "news" USING GIN ("tags");

CREATE TABLE "news_tags" (
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "keywords" TEXT NOT NULL DEFAULT '',
    "i18n" JSONB NOT NULL DEFAULT '{}',
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "news_tags_pkey" PRIMARY KEY ("slug")
);
CREATE UNIQUE INDEX "news_tags_label_key" ON "news_tags"("label");

-- Начальный список; редактируется в админке. Ключевые слова ищутся по началу слова в заголовке.
INSERT INTO "news_tags" ("slug", "label", "keywords", "i18n", "order") VALUES
  ('gcb', 'ГЦБ', 'гцб, гко, гкв, казначейск, государственных ценных, государственные ценные, государственным ценным', '{"ky":{"label":"МБК"},"en":{"label":"Government securities"}}', 10),
  ('obligacii', 'Облигации', 'облигац, бонд, bond', '{"ky":{"label":"Облигациялар"},"en":{"label":"Bonds"}}', 20),
  ('akcii', 'Акции', 'акции, акций, акциям, акциями, акциях, shares, stock', '{"ky":{"label":"Акциялар"},"en":{"label":"Shares"}}', 30),
  ('aukciony', 'Аукционы', 'аукцион, auction', '{"ky":{"label":"Аукциондор"},"en":{"label":"Auctions"}}', 40),
  ('itogi-torgov', 'Итоги торгов', 'обзор торгов, итоги торгов, объем торгов, trading review, trading results', '{"ky":{"label":"Соода жыйынтыктары"},"en":{"label":"Trading results"}}', 50),
  ('listing', 'Листинг', 'листинг, делистинг, listing', '{"ky":{"label":"Листинг"},"en":{"label":"Listing"}}', 60),
  ('dividendy', 'Дивиденды', 'дивиденд, dividend', '{"ky":{"label":"Дивиденддер"},"en":{"label":"Dividends"}}', 70),
  ('sobraniya', 'Собрания акционеров', 'собрание акционер, собрания акционер, собрании акционер, общего собрания, общее собрание, shareholders meeting', '{"ky":{"label":"Акционерлердин жыйыны"},"en":{"label":"Shareholder meetings"}}', 80),
  ('ustojchivoe-razvitie', 'Устойчивое развитие', 'устойчив, esg, зелен, green, sustainab', '{"ky":{"label":"Туруктуу өнүгүү"},"en":{"label":"Sustainable development"}}', 90),
  ('indeks', 'Индекс КФБ', 'индекс, index', '{"ky":{"label":"КФБ индекси"},"en":{"label":"KSE Index"}}', 100),
  ('otchetnost', 'Отчётность', 'отчет, отчетност, аудит, report', '{"ky":{"label":"Отчеттуулук"},"en":{"label":"Reporting"}}', 110),
  ('uchastniki-torgov', 'Участники торгов', 'участник торгов, участником торгов, участники торгов, участниками торгов, брокер, дилер', '{"ky":{"label":"Соода катышуучулары"},"en":{"label":"Trading members"}}', 120),
  ('obuchenie', 'Обучение', 'обучени, семинар, тренинг, вебинар, training', '{"ky":{"label":"Окутуу"},"en":{"label":"Education"}}', 130);
