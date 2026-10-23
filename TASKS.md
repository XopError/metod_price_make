# Ответственные за продукт

Распределение по плану пользователя. Номер задачи в плане и номер GitHub Issue — разные значения.

| Участник | Задача плана | GitHub Issue | Работа | Статус |
| --- | --- | --- | --- | --- |
| alekstur | 1 | [#2](https://github.com/Vladimir3339/metod_price_make/issues/2) | Главная страница | Реализовано и проверено |
| alekstur | 2 | [#8](https://github.com/Vladimir3339/metod_price_make/issues/8) | Таблица сделок | Реализовано и проверено |
| alekstur | 3 | [#9](https://github.com/Vladimir3339/metod_price_make/issues/9) | Поиск и фильтры | Реализовано и проверено |
| alekstur | 4 | [#10](https://github.com/Vladimir3339/metod_price_make/issues/10) | Статистика | Реализовано и проверено |
| mkirillr | 5 | [#5](https://github.com/Vladimir3339/metod_price_make/issues/5) | Добавление сделок | Реализовано и проверено |
| mkirillr | 6 | [#11](https://github.com/Vladimir3339/metod_price_make/issues/11) | Изменение и удаление | Реализовано и проверено |
| mkirillr | 7 | [#12](https://github.com/Vladimir3339/metod_price_make/issues/12) | Основные показатели | Реализовано и проверено |
| mkirillr | 8 | [#13](https://github.com/Vladimir3339/metod_price_make/issues/13) | Автоматический пересчёт | Реализовано и проверено |
| egorfedorov-dev | 9 | [#4](https://github.com/Vladimir3339/metod_price_make/issues/4) | Хранение данных | Реализовано и проверено |
| egorfedorov-dev | 10 | [#14](https://github.com/Vladimir3339/metod_price_make/issues/14) | Сравнение групп | Реализовано и проверено |
| egorfedorov-dev | 11 | [#15](https://github.com/Vladimir3339/metod_price_make/issues/15) | Интеграция сегментации | Реализовано и проверено |
| egorfedorov-dev | 12 | [#7](https://github.com/Vladimir3339/metod_price_make/issues/7) | Зависимость от цены | Реализовано и проверено |
| yrikk455-hash | 13 | [#16](https://github.com/Vladimir3339/metod_price_make/issues/16) | Валидация | Реализовано и проверено |
| yrikk455-hash | 14 | [#17](https://github.com/Vladimir3339/metod_price_make/issues/17) | Ошибки и журнал | Реализовано и проверено |
| yrikk455-hash | 15 | [#18](https://github.com/Vladimir3339/metod_price_make/issues/18) | Интеграция | Реализовано и проверено |
| yrikk455-hash | 16 | [#19](https://github.com/Vladimir3339/metod_price_make/issues/19) | Тестирование | Проверки пройдены; осталось подтвердить Chrome |

XopError: #1, #3 и закрытый дубликат #6 оставлены без изменений. Его requirements.md из коммита 13fdd44 сохранён. Новая #15 относится к интеграции его алгоритма.

## Файлы и передача

Каждый файл имеет одного ответственного в [OWNERSHIP.json](OWNERSHIP.json). [CODEOWNERS](CODEOWNERS) назначает проверяющих в pull request; он не ограничивает права и не меняет авторство. Общая интеграция и документация закреплены за участником 4.

| Участник | Файлов |
| --- | --- |
| alekstur | 17 |
| mkirillr | 7 |
| egorfedorov-dev | 8 |
| yrikk455-hash | 41 |
| XopError | 13 |

Проверить покрытие: `python handoff.py --check`. Создать отдельные архивы: `python handoff.py --export ../participant-packs`. Архив каждого содержит только его файлы с исходными путями; объединение пяти архивов даёт весь продукт. В пакет не попадают базы, сертификаты, ключи, зависимости и .git.

Коммиты реализации внесены Codex через доступный аккаунт **alekstur**, ответственность не равна личному авторству. История не переписывалась. Чтобы коммит появился от участника, он должен проверить и изменить свои файлы, а затем сам сделать commit/push из своей учётной записи. Повторное копирование уже совпадающих файлов нового коммита не создаст.

[Контракты](documents/technical_contracts.md) · [Проверка требований](documents/acceptance.md).

## Коммиты завершения

Коммиты внесены через alekstur; ответственные за файлы указаны выше.

| Часть | Коммит |
| --- | --- |
| storage | [e505f25](https://github.com/Vladimir3339/metod_price_make/commit/e505f25fb3c856e8fbdf17a2de614ed866f68c11) |
| deal logic | [171766a](https://github.com/Vladimir3339/metod_price_make/commit/171766aa0f5eea4f099332d07cecd35a48f707b6) |
| analysis | [b2aef06](https://github.com/Vladimir3339/metod_price_make/commit/b2aef06849230804e7ab19c6ccedd0dcb1d28cd6) |
| API validation and logging | [a7c0be9](https://github.com/Vladimir3339/metod_price_make/commit/a7c0be9f7405333a3ebb54f254d68b9e016e9f38) |
| server tests and benchmarks | [23a15f3](https://github.com/Vladimir3339/metod_price_make/commit/23a15f3445727f2ea6987923a1a433c327082c5f) |
| client logic and refresh | [4f3c9ff](https://github.com/Vladimir3339/metod_price_make/commit/4f3c9ff3eeb2526260475cd2f4825d67558bd256) |
| interface | [38c59fa](https://github.com/Vladimir3339/metod_price_make/commit/38c59fa68d3c770d74f8f0ef0e9cc3e340815dc8) |
| demo analysis | [c479164](https://github.com/Vladimir3339/metod_price_make/commit/c47916419d12e7ab6ee3b4f31a0e89b306f84024) |
| client tests and shared cases | [4acaec9](https://github.com/Vladimir3339/metod_price_make/commit/4acaec9294679821ee84f678d9970ea861aab182) |
| contracts and acceptance | [bea9a20](https://github.com/Vladimir3339/metod_price_make/commit/bea9a2045c27a59f7ecef762dc75ab932d04f48d) |

Распределение файлов и пакеты передачи сохраняются следующим отдельным коммитом.
