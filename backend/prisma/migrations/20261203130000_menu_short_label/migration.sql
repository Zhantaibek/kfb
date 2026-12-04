-- Короткое название пункта меню — для строки навигации шапки (полное остаётся в бургер-меню и на страницах).
-- Переводы короткого названия — в i18n.ky.shortLabel / i18n.en.shortLabel.
ALTER TABLE "menu" ADD COLUMN "short_label" TEXT NOT NULL DEFAULT '';

UPDATE "menu" AS m
SET "short_label" = v.ru,
    "i18n" = jsonb_set(
      jsonb_set(COALESCE(m."i18n", '{}'::jsonb), '{ky}', COALESCE(m."i18n"->'ky', '{}'::jsonb) || jsonb_build_object('shortLabel', v.ky)),
      '{en}', COALESCE(m."i18n"->'en', '{}'::jsonb) || jsonb_build_object('shortLabel', v.en)
    )
FROM (VALUES
  ('menu-top-about',       'О Бирже',              'Биржа жөнүндө',      'About'),
  ('menu-top-market',      'Статистика',           'Статистика',         'Statistics'),
  ('menu-top-disclosure',  'Раскрытие информации', 'Маалымат ачыктыгы',  'Disclosure'),
  ('menu-top-sustainable', 'Устойчивое развитие',  'Туруктуу өнүгүү',    'Sustainability'),
  ('menu-top-gcb-invest',  'ГЦБ',                  'МБК',                'Gov. securities'),
  ('menu-top-education',   'Обучение',             'Окутуу',             'Training')
) AS v(id, ru, ky, en)
WHERE m."id" = v.id;
