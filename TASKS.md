# Кто отвечает за какую часть

Участники ниже — ответственные по Issues и контрактам. Код этих частей реализован Codex и внесён через аккаунт **alekstur** по поручению пользователя. Таблица не означает, что остальные участники лично написали эти коммиты. Авторство Git не подменялось.

| Участник по задаче | Issue | Часть и основные файлы | Коммиты реализации |
| --- | --- | --- | --- |
| **alekstur** | [#2](https://github.com/Vladimir3339/metod_price_make/issues/2) | Главная, навигация, Provider и обмен с API: `frontend/App.tsx`, `Provider.tsx`, `gateway.ts`, `contracts.ts`, `styles.css` | [afc33f0](https://github.com/Vladimir3339/metod_price_make/commit/afc33f051c54e130e1fdd4ab27b5f0df7ff2cc08), [8f7abe2](https://github.com/Vladimir3339/metod_price_make/commit/8f7abe2711333f066d3fa0d62f87afc4cb269c79), [df82a57](https://github.com/Vladimir3339/metod_price_make/commit/df82a5788326bc8e9b378d2ca07e8b349c5e04ec) |
| **mkirillr** | [#5](https://github.com/Vladimir3339/metod_price_make/issues/5) | Создание клиентов/сделок и фильтры: `backend/main.py`, `schemas.py`, `frontend/Deals.tsx` | [b4becb1](https://github.com/Vladimir3339/metod_price_make/commit/b4becb1683d010c8c2c24ecf5c5d2be9294b63e8), [6a0bc4d](https://github.com/Vladimir3339/metod_price_make/commit/6a0bc4d09902368bbd2b9dc6516e882728a32be1) |
| **egorfedorov-dev** | [#4](https://github.com/Vladimir3339/metod_price_make/issues/4) | PostgreSQL, миграции и начальные данные: `backend/database.py`, `migrate.py`, `fixture.json`, `requirements.lock` | [501b71b](https://github.com/Vladimir3339/metod_price_make/commit/501b71bc25ab225feb655aeaa91a7c1b9dc766f7), [aa13790](https://github.com/Vladimir3339/metod_price_make/commit/aa137905bfd9b59fc8ca27242326833cfc675088) |
| **XopError** | [#1](https://github.com/Vladimir3339/metod_price_make/issues/1), [#3](https://github.com/Vladimir3339/metod_price_make/issues/3) | Материалы и методика: `documents/materials.md`, `domain_dictionary.md`, `pricing_methodology.md`, `open_questions.md`, `pilot_plan.md`. Сегментация: `backend/segmentation.py`, `frontend/segmentation.ts`, `Segments.tsx` | [79953cd](https://github.com/Vladimir3339/metod_price_make/commit/79953cd04677a0b1a45c5bf9e778cb7379ea09b1), [d25b2f3](https://github.com/Vladimir3339/metod_price_make/commit/d25b2f3a9cb6d6cad1f35f8aad0ef83cb85d6a06), [3dae5e0](https://github.com/Vladimir3339/metod_price_make/commit/3dae5e081556377fef99f7e0a9ee1cfe3b90a1d1) |
| **yrikk455-hash** | [#7](https://github.com/Vladimir3339/metod_price_make/issues/7) | Показатели, диапазоны, сравнения и графики: `backend/analytics.py`, `frontend/analytics.ts`, `AnalyticsPage.tsx` | [482e299](https://github.com/Vladimir3339/metod_price_make/commit/482e299c24b420ba3b6d9e48b028fb6f3742a8ba), [05576ff](https://github.com/Vladimir3339/metod_price_make/commit/05576ffadbb72c1c015d1fbf67a5b9f9cc10ec17), [e39c3c1](https://github.com/Vladimir3339/metod_price_make/commit/e39c3c16011f916960c47173878eea345900421b) |

## Общие работы

Эти изменения затрагивают несколько частей; их не следует приписывать одному участнику из таблицы.

| Работа | Файлы | Коммиты |
| --- | --- | --- |
| Проверки API, клиента и одинаковых расчётов Python/TypeScript | `backend/test_system.py`, `export_parity.py`, `frontend/domain.test.ts`, `parity.ts`, `parity-cases.json` | [a40f515](https://github.com/Vladimir3339/metod_price_make/commit/a40f5158e1628b907b3d53a8b7df946edae4bb06), [eaf6735](https://github.com/Vladimir3339/metod_price_make/commit/eaf67353c1bf5a26355e1f4710f2e23a07a4a83d) |
| Производительность и одновременный запуск API/БД | `backend/analytics.py`, `database.py`, `migrate.py`, `load_test.py`, `Dockerfile` | [e388ef1](https://github.com/Vladimir3339/metod_price_make/commit/e388ef1e94b7a63cfbdde7861f5bfe32215ea540) |
| Серверный режим по умолчанию и источники расчёта | `frontend/Provider.tsx`, `AnalysisSources.tsx`, `AnalyticsPage.tsx`, `Deals.tsx`, `nginx.conf` | [dfc2449](https://github.com/Vladimir3339/metod_price_make/commit/dfc2449cacf4596c5b4f217cd580c7116a855748) |
| Docker, запуск и HTTPS | `compose.yaml`, `Caddyfile.local`, Dockerfile каждой части, `README.md` | [c315d0d](https://github.com/Vladimir3339/metod_price_make/commit/c315d0d8475aa83278600c75da53ab2ef983743b), [833541b](https://github.com/Vladimir3339/metod_price_make/commit/833541b02a13037389b59f860354fbd412d045b9) |
| Отчёт проверки ФТ/НФТ и замеры | `documents/acceptance.md`, `load-test-http.json`, `load-test-https.json` | [1f77c99](https://github.com/Vladimir3339/metod_price_make/commit/1f77c99c968baf379d39e7dca1b9adcc4a00574d) |

#1 выполнен частично: PPTX/Protocol разобраны не полностью, методика demo-v1 требует согласования. #6 — закрытый дубликат #3. Техническая реализация остальных частей не означает автоматического закрытия Issues или полной приёмки требований.

[Контракты участников](documents/technical_contracts.md) · [Проверка требований](documents/acceptance.md).
