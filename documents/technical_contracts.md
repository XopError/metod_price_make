# Контракты участников проекта «Методика ценообразования»

Репозиторий: `Vladimir3339/metod_price_make`. Ветка: **`web_prog`**. Обновлено 17 октября 2026 года.

Контракты разнесены по отдельным файлам: каждый участник открывает свой документ с входами, выходами, ответственностью, зависимостями, файлами реализации и критериями приёмки. Этот файл служит оглавлением и заменяет прежний объединённый документ; содержание индивидуальных контрактов перенесено без потери требований.

| Участник | Отдельный контракт | Issues | Ответственность |
| --- | --- | --- | --- |
| alekstur | [contract_alekstur.md](contract_alekstur.md) | [#2](https://github.com/Vladimir3339/metod_price_make/issues/2) | Главная страница, Provider и интеграция интерфейса |
| mkirillr | [contract_mkirillr.md](contract_mkirillr.md) | [#5](https://github.com/Vladimir3339/metod_price_make/issues/5) | Клиенты, форма и запись сделок |
| egorfedorov-dev | [contract_egorfedorov-dev.md](contract_egorfedorov-dev.md) | [#4](https://github.com/Vladimir3339/metod_price_make/issues/4) | База данных, миграции, репозитории |
| XopError | [contract_XopError.md](contract_XopError.md) | [#1](https://github.com/Vladimir3339/metod_price_make/issues/1), [#3](https://github.com/Vladimir3339/metod_price_make/issues/3) | Материалы заказчика, методика, сегментация |
| yrikk455-hash | [contract_yrikk455-hash.md](contract_yrikk455-hash.md) | [#7](https://github.com/Vladimir3339/metod_price_make/issues/7) | Расчёты, диапазоны, сравнения и графики |

[Общие архитектура, DTO, API и порядок интеграции](contracts_common.md) обязательны для всех пяти контрактов. Публичные форматы заданы там один раз, чтобы изменения не расходились между документами.

Issue [#6](https://github.com/Vladimir3339/metod_price_make/issues/6) закрыт как дубликат #3 и покрывается контрактом XopError.

Архитектура: React + TypeScript + Vite → PricingProvider / DemoGateway, далее HttpGateway → FastAPI → PostgreSQL. Формулы demo-v1 и технические допущения явно обозначены как предложения для демо; согласование с заказчиком входит в #1. Подготовка контрактов не означает реализацию или закрытие Issues.
