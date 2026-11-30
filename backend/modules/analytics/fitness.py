"""Пригодность имеющихся заявок и запрет утечки будущих признаков.

Прогноз здесь не обучается. Функции нужны, чтобы неподходящие поля и пересечение
одной сделки между обучением и проверкой не проходили молча.
"""

FORBIDDEN_FEATURES = (
    'outcome', 'agreement', 'finalPriceMinor', 'paidAmount', 'finalStatus',
    'commentAfterPrice', 'futureDiscount', 'leaseClosedAfter',
)

DATA_CARD = {
    'sourceName': 'Учебные заявки программы, backend/storage/fixture.json',
    'sourceUrl': None,
    'license': None,
    'rowMeaning': 'Одно учебное предложение пакета: названная цена и покупка или отказ.',
    'rows': 24,
    'clients': 4,
    'productsWithDeals': 1,
    'refusalsPresent': True,
    'purchasesOnly': False,
    'currency': 'RUB',
    'vat': 'В заявке не задан. Суммы не складываются как будто НДС уже согласован.',
    'europlanTransfer': False,
    'mode': 'scenario',
    'verifiedModel': False,
    'tasks': {
        'interfaceDemo': True,
        'economicCheck': 'partial',
        'outcomeForecast': False,
        'priceEffect': False,
        'personalRule': False,
    },
    'limits': [
        'Нет себестоимости, результата лизинга, премии и затрат проверки.',
        'Нет признаков, известных до называния цены.',
        'Нет номера предложения в торге и отдельного времени исхода.',
        'Все 24 заявки относятся к пакету A. У пакета B заявок нет.',
        'Цена в заявке — учебное предложение, не наблюдение Европлана.',
    ],
}


def reject_future_features(names):
    blocked = [name for name in names if name in FORBIDDEN_FEATURES]
    if blocked:
        raise ValueError('Признак появился после цены: ' + ', '.join(blocked))
    return list(names)


def assert_deal_split(train_ids, test_ids):
    overlap = set(train_ids) & set(test_ids)
    if overlap:
        raise ValueError('Одна сделка попала и в обучение, и в проверку')


def fit_scaler(rows, field):
    if not rows:
        raise ValueError('Масштаб считается только по обучающим строкам')
    values = [row[field] for row in rows]
    mean = sum(values) / len(values)
    variance = sum((value - mean) ** 2 for value in values) / len(values)
    return {'mean': mean, 'std': variance ** 0.5 or 1.0, 'trainedOn': len(rows)}


def apply_scaler(value, stats):
    return (value - stats['mean']) / stats['std']


def forecast_gate():
    return {
        'status': 'withheld',
        'reason': 'Персональный прогноз не выдаётся: в учебных заявках нет признаков до цены, нет случайного назначения цены и нет подтверждения переносимости на клиентов Европлана.',
    }
