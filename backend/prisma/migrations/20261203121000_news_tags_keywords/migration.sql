-- Уточнение ключевых слов начальных тегов после проверки на архиве kse.kg:
-- «stock» ловил «stock exchange», «аудит» — «комитет по аудиту»; не находились «общим собранием», «ГОСА», «Информация о торгах».
UPDATE "news_tags" SET "keywords" = 'акции, акций, акциям, акциями, акциях, shares' WHERE "slug" = 'akcii';
UPDATE "news_tags" SET "keywords" = 'отчет, отчетност, аудиторск, финансовая отчетность, report' WHERE "slug" = 'otchetnost';
UPDATE "news_tags" SET "keywords" = 'собрание акционер, собрания акционер, собрании акционер, собранием акционер, общего собрания, общее собрание, общим собранием, годового собрания, госа, воса, shareholders meeting, general meeting' WHERE "slug" = 'sobraniya';
UPDATE "news_tags" SET "keywords" = 'обзор торгов, итоги торгов, объем торгов, информация о торгах, результаты торгов, trading review, trading results' WHERE "slug" = 'itogi-torgov';
