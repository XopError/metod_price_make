"""Р3. Советчик экономики и цены для одного уже выбранного состава.

Ячейка — точная предложенная цена. Цены не склеиваются и середина диапазона не считается.
Себестоимость задаётся явно и не становится запретом. Верхняя цена — граница наблюдения.
Историческая доля описывает ячейку. Она не объявляется причинным эффектом цены.
Персональная модель не обучается на цене, которую выбрал менеджер.
Проверка пилота идёт по назначенной группе. «Следовал совету» остаётся диагностикой.
"""
from __future__ import annotations

import hashlib
import json
import math
import time
from decimal import Decimal, ROUND_HALF_UP
from fractions import Fraction
from uuid import uuid4

from .fitness import DATA_CARD, forecast_gate

METHOD_VERSION = 'r3-advisor-v2'
Z_TWO_SIDED = 1.96
Z_ONE_SIDED = 1.645

ECONOMICS_FIELDS = (
    'leaseMarginMinor', 'serviceCostMinor', 'giftCostMinor', 'managerPayMinor',
    'checkCostMinor', 'dealerMinMinor', 'dealerMaxMinor', 'concessionMinor',
    'leaseLink', 'qLeaseWithService', 'qLeaseOnly', 'qWalkAway',
)
POLICY_FIELDS = (
    'agreementFloor', 'minCell', 'businessLiftMinor', 'deltaProfitMinor', 'deltaLease',
)
NON_NEGATIVE = (
    'serviceCostMinor', 'giftCostMinor', 'managerPayMinor', 'checkCostMinor',
    'dealerMinMinor', 'dealerMaxMinor', 'concessionMinor',
)


class LCG:
    """Один и тот же генератор в Python и в интерфейсе. Остаток по модулю принят явно."""

    def __init__(self, seed):
        self.state = int(seed) & 0xFFFFFFFF

    def next_uint32(self):
        self.state = (1664525 * self.state + 1013904223) & 0xFFFFFFFF
        return self.state

    def below(self, count):
        if count <= 0:
            raise ValueError('Нечего перетасовывать')
        return self.next_uint32() % count


def round_minor(value):
    decimal = Decimal(value.numerator) / Decimal(value.denominator)
    return int(decimal.quantize(Decimal('1'), rounding=ROUND_HALF_UP))


def wilson(successes, total, z):
    if total <= 0:
        return None
    proportion = successes / total
    z2 = z * z
    denominator = 1 + z2 / total
    center = (proportion + z2 / (2 * total)) / denominator
    margin = z * math.sqrt(proportion * (1 - proportion) / total + z2 / (4 * total * total)) / denominator
    return max(0.0, center - margin), min(1.0, center + margin)


def _blank_economics():
    return {name: None for name in ECONOMICS_FIELDS}


def _blank_policy():
    return {name: None for name in POLICY_FIELDS}


def _require_map(value, fields, title):
    if value is None:
        value = {}
    if not isinstance(value, dict):
        raise ValueError(title + ' переданы не объектом')
    unknown = set(value) - set(fields)
    if unknown:
        raise ValueError('Неизвестное поле: ' + ', '.join(sorted(unknown)))
    cleaned = {name: value.get(name) for name in fields}
    return cleaned


def _check_economics(economics):
    for name in NON_NEGATIVE:
        value = economics[name]
        if value is None:
            continue
        if isinstance(value, bool) or not isinstance(value, int) or value < 0:
            raise ValueError('Поле ' + name + ' должно быть целым числом от нуля или пустым')
    lease = economics['leaseMarginMinor']
    if lease is not None and (isinstance(lease, bool) or not isinstance(lease, int)):
        raise ValueError('Маржа лизинга должна быть целым числом копеек или пустой')
    low, high = economics['dealerMinMinor'], economics['dealerMaxMinor']
    if (low is None) != (high is None):
        raise ValueError('Диапазон дилера задаётся парой границ или не задаётся')
    if low is not None and low > high:
        raise ValueError('Нижняя граница дилера выше верхней')
    link = economics['leaseLink']
    if link not in (None, 'fixed', 'depends'):
        raise ValueError('Связь лизинга с ценой услуги: fixed, depends или пусто')
    shares = _shares(economics)
    if link == 'depends' and shares is None and any(economics[name] is not None for name in ('qLeaseWithService', 'qLeaseOnly', 'qWalkAway')):
        raise ValueError('Три вероятности исхода задаются вместе')


def _check_policy(policy):
    floor = policy['agreementFloor']
    if floor is not None and (isinstance(floor, bool) or not isinstance(floor, (int, float)) or not 0 < float(floor) < 1):
        raise ValueError('Порог согласия q задаётся между 0 и 1 или остаётся пустым')
    cell = policy['minCell']
    if cell is not None and (isinstance(cell, bool) or not isinstance(cell, int) or cell < 1):
        raise ValueError('Минимальный объём ячейки — целое число от 1 или пусто')
    for name in ('businessLiftMinor', 'deltaProfitMinor'):
        value = policy[name]
        if value is not None and (isinstance(value, bool) or not isinstance(value, int) or value < 0):
            raise ValueError('Поле ' + name + ' должно быть целым от нуля или пустым')
    delta = policy['deltaLease']
    if delta is not None and (isinstance(delta, bool) or not isinstance(delta, (int, float)) or not 0 <= float(delta) < 1):
        raise ValueError('Допуск конверсии δp задаётся от 0 до 1, не включая 1, или остаётся пустым')


def rule_version(economics, policy):
    payload = {'economics': economics, 'method': METHOD_VERSION, 'policy': policy}
    raw = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    return hashlib.sha256(raw.encode()).hexdigest()[:16]


def _cells(deals):
    grouped = {}
    for deal in deals:
        price = deal.get('priceMinor')
        outcome = deal.get('outcome')
        if isinstance(price, bool) or not isinstance(price, int) or price < 1:
            raise ValueError('В заявке нет целой цены')
        if outcome not in ('purchase', 'refusal'):
            raise ValueError('Решение заявки — покупка или отказ')
        row = grouped.setdefault(price, {'priceMinor': price, 'dealsCount': 0, 'purchasesCount': 0})
        row['dealsCount'] += 1
        if outcome == 'purchase':
            row['purchasesCount'] += 1
    return [grouped[price] for price in sorted(grouped)]


def _shares(economics):
    names = ('qLeaseWithService', 'qLeaseOnly', 'qWalkAway')
    values = [economics[name] for name in names]
    if all(value is None for value in values):
        return None
    if any(value is None for value in values):
        return None
    cleaned = []
    for value in values:
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= float(value) <= 1:
            raise ValueError('Вероятность исхода — число от 0 до 1')
        cleaned.append(float(value))
    if abs(sum(cleaned) - 1) > 1e-9:
        raise ValueError('Вероятности исходов должны давать в сумме 1')
    return cleaned


def _money_ready(economics):
    missing = [name for name in ('serviceCostMinor', 'managerPayMinor', 'checkCostMinor') if economics[name] is None]
    link = economics['leaseLink']
    if link == 'fixed' and economics['leaseMarginMinor'] is None:
        missing.append('leaseMarginMinor')
    if link == 'depends':
        if economics['leaseMarginMinor'] is None:
            missing.append('leaseMarginMinor')
        if _shares(economics) is None:
            missing.append('outcomeShares')
    return missing


def _costs(economics):
    return Fraction(economics['managerPayMinor']) + Fraction(economics['checkCostMinor'])


def _expected(purchases, total, price, economics):
    if _money_ready(economics) or total <= 0:
        return None
    rate = Fraction(purchases, total)
    margin = rate * (Fraction(price) - Fraction(economics['serviceCostMinor'])) - _costs(economics)
    link = economics['leaseLink']
    if link == 'fixed':
        return Fraction(economics['leaseMarginMinor']) + margin
    if link == 'depends':
        q_ls, q_l, q_0 = _shares(economics)
        lease = Fraction(economics['leaseMarginMinor'])
        service = Fraction(price) - Fraction(economics['serviceCostMinor'])
        costs = _costs(economics)
        return (Fraction(q_ls) * (lease + service - costs)
                + Fraction(q_l) * (lease - costs)
                + Fraction(q_0) * (-costs))
    return margin


def _at_rate(rate, price, economics):
    if economics['leaseLink'] == 'depends' or _money_ready(economics):
        return None
    margin = Fraction(rate).limit_denominator(10**12) * (Fraction(price) - Fraction(economics['serviceCostMinor'])) - _costs(economics)
    if economics['leaseLink'] == 'fixed':
        return Fraction(economics['leaseMarginMinor']) + margin
    return margin


def _gift(economics):
    names = ('leaseMarginMinor', 'giftCostMinor', 'managerPayMinor', 'checkCostMinor')
    missing = [name for name in names if economics[name] is None]
    if missing:
        return {'profitMinor': None, 'leaseMinor': economics['leaseMarginMinor'], 'serviceMinor': None,
                'payMinor': None if economics['managerPayMinor'] is None else -economics['managerPayMinor'],
                'checkMinor': None if economics['checkCostMinor'] is None else -economics['checkCostMinor'],
                'missing': missing,
                'message': 'Деньги подарка не установлены: пустое поле не заменяется нулём. Прибыль лизинга не приписывается подарку.'}
    return {'profitMinor': economics['leaseMarginMinor'] - economics['giftCostMinor'] - economics['managerPayMinor'] - economics['checkCostMinor'],
            'leaseMinor': economics['leaseMarginMinor'], 'serviceMinor': -economics['giftCostMinor'],
            'payMinor': -economics['managerPayMinor'], 'checkMinor': -economics['checkCostMinor'], 'missing': [],
            'message': 'Прибыль лизинга показана отдельно и не считается прибылью подарка.'}


def advise(deals, economics=None, policy=None, scope=None, revision=None, advice_id=None, created_at=None):
    started = time.perf_counter()
    economics = _require_map(economics, ECONOMICS_FIELDS, 'Экономика')
    policy = _require_map(policy, POLICY_FIELDS, 'Правило')
    _check_economics(economics)
    _check_policy(policy)
    cells = _cells(deals)
    missing_money = _money_ready(economics)
    warnings = [
        {'code': 'NOT_CAUSAL', 'message': 'Доля согласия в ячейке описывает историю предложенной цены. Это не причинный эффект цены.'},
        {'code': 'NOT_A_BLOCK', 'message': 'Совет не запрещает сделку, не переписывает цену и не заменяет решение менеджера.'},
        {'code': 'COST_IS_ANCHOR', 'message': 'Себестоимость — ориентир расчёта, а не разрешённая нижняя цена и не пол предложения.'},
        {'code': 'PACKAGE_PRICE', 'message': 'Цена считается на весь выбранный состав, а не как сумма прайсов отдельных услуг.'},
    ]
    if not cells:
        warnings.append({'code': 'NO_DATA', 'message': 'Для этого состава нет заявок. Цену не назначаем.'})
    elif len(cells) == 1:
        warnings.append({'code': 'SINGLE_PRICE', 'message': 'В истории одна цена. Сравнивать нечего: это сценарий, не выбор среди цен.'})
    if missing_money:
        warnings.append({'code': 'MONEY_NOT_ESTABLISHED', 'message': 'Деньги всей сделки не установлены. Пустые поля: ' + ', '.join(missing_money) + '.'})
    if economics['dealerMinMinor'] is None:
        warnings.append({'code': 'DEALER_RANGE_MISSING', 'message': 'Диапазон дилера не задан. Минимум и максимум истории — описание предложений, не разрешённый коридор.'})

    described = []
    for cell in cells:
        total, purchases = cell['dealsCount'], cell['purchasesCount']
        two = wilson(purchases, total, Z_TWO_SIDED)
        one = wilson(purchases, total, Z_ONE_SIDED)
        expected = _expected(purchases, total, cell['priceMinor'], economics)
        low_profit = _at_rate(two[0], cell['priceMinor'], economics) if two else None
        high_profit = _at_rate(two[1], cell['priceMinor'], economics) if two else None
        thin = policy['minCell'] is None or total < policy['minCell']
        below = economics['serviceCostMinor'] is not None and cell['priceMinor'] < economics['serviceCostMinor']
        described.append({
            'priceMinor': cell['priceMinor'], 'dealsCount': total, 'purchasesCount': purchases,
            'refusalsCount': total - purchases,
            'agreementRate': None if total == 0 else purchases / total,
            'wilsonLow': None if two is None else two[0], 'wilsonHigh': None if two is None else two[1],
            'wilsonLowerOneSided': None if one is None else one[0],
            'thin': thin, 'belowCostAnchor': below,
            'expectedProfitMinor': None if expected is None else round_minor(expected),
            'scenarioLowMinor': None if low_profit is None else round_minor(low_profit),
            'scenarioHighMinor': None if high_profit is None else round_minor(high_profit),
            'isStarting': False, 'isCeiling': False, 'isUpperObserved': False,
        })

    def best(rows):
        ready = []
        for row in rows:
            value = _expected(row['purchasesCount'], row['dealsCount'], row['priceMinor'], economics)
            if value is not None:
                ready.append((value, row))
        if not ready:
            return None
        ready.sort(key=lambda item: (-item[0], item[1]['priceMinor']))
        return ready[0][1]

    simple = best(described)
    supported = described if policy['minCell'] is None else [row for row in described if row['dealsCount'] >= policy['minCell']]
    gate = [row for row in supported if row['wilsonLowerOneSided'] is not None and row['wilsonLowerOneSided'] >= policy['agreementFloor']] if policy['agreementFloor'] is not None else supported
    ceiling = None
    starting = None
    if policy['minCell'] is None:
        warnings.append({'code': 'NO_SUPPORT_RULE', 'message': 'Минимальный объём ячейки не задан. Цену рекомендации не назначаем, доли в таблице остаются видны.'})
    elif policy['agreementFloor'] is not None and not gate:
        warnings.append({'code': 'NO_CEILING', 'message': 'Нет цены с опорой и нижней односторонней границей согласия не ниже q. Рекомендацию по этому правилу не назначаем.'})
    else:
        starting = best(gate)
        if starting is not None:
            starting['isStarting'] = True
    if policy['agreementFloor'] is not None and policy['minCell'] is not None and gate:
        ceiling = max(gate, key=lambda row: row['priceMinor'])
        ceiling['isCeiling'] = True
    if simple is not None and starting is not None and simple['priceMinor'] != starting['priceMinor']:
        warnings.append({'code': 'SIMPLE_DIFFERS', 'message': 'Простое правило без порога q даёт другую цену. Рекомендация остаётся внутри цен, прошедших q.'})
    if described:
        described[-1]['isUpperObserved'] = True
    ceiling_is_decision = False
    status = 'no_data' if not described else 'scenario'
    if any(row['thin'] for row in described) and described:
        warnings.append({'code': 'THIN_CELL', 'message': 'Есть тонкая ячейка или объём ячейки не задан. Для неё показан сценарий, а не гарантия.'})
    if any(row['belowCostAnchor'] for row in described):
        warnings.append({'code': 'BELOW_COST_ANCHOR', 'message': 'Есть цена ниже себестоимости-ориентира. Она остаётся в таблице: ориентир не запрещает предложение.'})
    if starting is not None and economics['dealerMinMinor'] is not None:
        if not economics['dealerMinMinor'] <= starting['priceMinor'] <= economics['dealerMaxMinor']:
            warnings.append({'code': 'OUTSIDE_DEALER_BAND', 'message': 'Стартовая цена вне названного диапазона дилера. Совет её показывает и не запрещает сделку.'})

    concession = _concession(starting, described, economics)
    observed_prices = [row['priceMinor'] for row in described]
    result = {
        'id': advice_id or str(uuid4()),
        'methodVersion': METHOD_VERSION,
        'ruleVersion': rule_version(economics, policy),
        'scope': scope,
        'dataRevision': revision,
        'createdAt': created_at,
        'status': status,
        'blocksDeal': False,
        'rewritesOffer': False,
        'moneyStatus': 'established' if not missing_money and described else 'not_established',
        'missingMoney': missing_money,
        'causalPriceEffect': False,
        'composition': 'выбранный пакет целиком',
        'assumptions': _assumptions(economics),
        'costAnchorMinor': economics['serviceCostMinor'],
        'dealerMinMinor': economics['dealerMinMinor'],
        'dealerMaxMinor': economics['dealerMaxMinor'],
        'observedMinMinor': observed_prices[0] if observed_prices else None,
        'observedMaxMinor': observed_prices[-1] if observed_prices else None,
        'upperPriceMinor': observed_prices[-1] if observed_prices else None,
        'upperPriceRole': 'исследуемая граница наблюдения, не гарантированный отказ',
        'mode': 'scenario',
        'verifiedModel': False,
        'dataCard': DATA_CARD,
        'forecast': forecast_gate(),
        'qOutcome': 'покупка услуги',
        'wilsonTwoSidedRole': 'двусторонний 95% интервал Уилсона',
        'wilsonOneSidedRole': 'односторонняя нижняя 95% граница Уилсона, не двусторонний интервал',
        'startingPriceMinor': None if starting is None else starting['priceMinor'],
        'startingRole': None if starting is None else ('цена с наибольшим ожидаемым результатом среди цен, прошедших q' if policy['agreementFloor'] is not None else 'цена с наибольшим ожидаемым результатом среди ячеек с заданной опорой'),
        'simpleAlternativePriceMinor': None if simple is None else simple['priceMinor'],
        'ceilingPriceMinor': None if ceiling is None else ceiling['priceMinor'],
        'ceilingIsDecision': ceiling_is_decision,
        'ceilingRole': 'верхняя цена, проходящая заданный вероятностный критерий; не цена гарантированного отказа',
        'personalization': {
            'status': 'unavailable',
            'beatsSimpleAlternative': None,
            'reason': forecast_gate()['reason'],
        },
        'cells': described,
        'gift': _gift(economics),
        'concession': concession,
        'sourceDealCount': len(deals),
        'warnings': warnings,
        'elapsedMs': round((time.perf_counter() - started) * 1000, 3),
        'economics': economics,
        'policy': policy,
    }
    return result


def _assumptions(economics):
    link = economics['leaseLink']
    lines = [
        'Отказ остаётся в знаменателе. Пустая себестоимость не заменяется нулём.',
        'Премия и затраты проверки вычитаются из заявки один раз.',
    ]
    if link == 'fixed':
        lines.append('Пользователь указал, что заключение лизинга не зависит от цены услуги. Результат лизинга входит в каждую заявку один раз.')
    elif link == 'depends':
        lines.append('Вероятности трёх исходов заданы пользователем. Это сценарное предположение, не прогноз модели.')
    else:
        lines.append('Результат лизинга не входит в выбор цены: не сказано, зависит ли заключение лизинга от цены услуги.')
    return lines


def _concession(starting, cells, economics):
    discount = economics['concessionMinor']
    if discount is None:
        return {'priceMinor': None, 'agreementRate': None, 'expectedProfitMinor': None,
                'message': 'Уступка не задана. Чужую долю согласия на неё не переносим.'}
    if starting is None:
        return {'priceMinor': None, 'agreementRate': None, 'expectedProfitMinor': None,
                'message': 'Нет стартовой цены с установленными деньгами, поэтому цену уступки не из чего вычитать.'}
    price = starting['priceMinor'] - discount
    if price < 1:
        return {'priceMinor': price, 'agreementRate': None, 'expectedProfitMinor': None,
                'message': 'Уступка не оставляет положительную цену. Долю согласия с другой ячейки не берём.'}
    found = next((row for row in cells if row['priceMinor'] == price), None)
    if found is None:
        return {'priceMinor': price, 'agreementRate': None, 'expectedProfitMinor': None,
                'message': 'Для цены уступки нет своей ячейки. Долю согласия с другой цены не берём.'}
    return {'priceMinor': price, 'agreementRate': found['agreementRate'], 'expectedProfitMinor': found['expectedProfitMinor'],
            'message': 'Уступка сравнена только со своей ячейкой той же цены.'}


def lesson_deals():
    """Учебные 1000 / 1500 / 2000 ₽. Не продажи Европлана."""
    def pack(price, purchases, total):
        return [{'priceMinor': price, 'outcome': 'purchase'} for _ in range(purchases)] + [
            {'priceMinor': price, 'outcome': 'refusal'} for _ in range(total - purchases)]
    return pack(100000, 90, 100) + pack(150000, 55, 100) + pack(200000, 40, 100)


def lesson_economics():
    return {'leaseMarginMinor': 0, 'serviceCostMinor': 40000, 'giftCostMinor': 40000,
            'managerPayMinor': 0, 'checkCostMinor': 0, 'dealerMinMinor': 100000,
            'dealerMaxMinor': 200000, 'concessionMinor': 50000}


def lesson_policy():
    return {'agreementFloor': 0.5, 'minCell': 50, 'businessLiftMinor': None,
            'deltaProfitMinor': None, 'deltaLease': None}


def _mean(rows, field):
    values = [row[field] for row in rows if row.get(field) is not None]
    if not values:
        return None, 0
    return sum(values, Fraction(0)) / len(values), len(values)


def _lease_rate(rows):
    if not rows:
        return None
    return Fraction(sum(1 for row in rows if row['leaseClosed']), len(rows))


def resample(rows, rng, by_manager):
    if not rows:
        return []
    if not by_manager:
        return [rows[rng.below(len(rows))] for _ in range(len(rows))]
    order, groups = [], {}
    for row in rows:
        key = row.get('managerId')
        if key not in groups:
            order.append(key)
            groups[key] = []
        groups[key].append(row)
    picked = [order[rng.below(len(order))] for _ in range(len(order))]
    sample = []
    for key in picked:
        sample.extend(groups[key])
    return sample


def _percentile(values, numerator, denominator):
    ordered = sorted(values)
    span = len(ordered) - 1
    scaled = span * numerator
    low = scaled // denominator
    remainder = scaled % denominator
    if remainder == 0:
        return ordered[low]
    high = ordered[low + 1]
    return ordered[low] + (high - ordered[low]) * Fraction(remainder, denominator)


def _group_view(rows):
    profit, money_rows = _mean(rows, 'profitMinor')
    return {
        'requests': len(rows),
        'moneyRows': money_rows,
        'meanProfitMinor': None if profit is None else round_minor(profit),
        'leaseRate': None if not rows else float(_lease_rate(rows)),
    }


def conclude(lower_profit, lower_lease, point_lease, policy, money_established, comparable):
    if not comparable:
        return 'данных недостаточно'
    if not money_established:
        return 'деньги по всему потоку не установлены'
    if lower_profit is None or lower_lease is None:
        return 'данных недостаточно'
    if policy['businessLiftMinor'] is None or policy['deltaProfitMinor'] is None or policy['deltaLease'] is None:
        return 'допуски не заданы'
    lift = Fraction(policy['businessLiftMinor'])
    delta_profit = Fraction(policy['deltaProfitMinor'])
    delta_lease = Fraction(str(policy['deltaLease'])) if not isinstance(policy['deltaLease'], Fraction) else policy['deltaLease']
    if lower_lease <= -delta_lease:
        if point_lease is not None and point_lease <= -delta_lease:
            return 'защита конверсии не пройдена'
        return 'данных недостаточно'
    if lower_profit > 0 and lower_profit >= lift:
        return 'рост прибыли при защите конверсии'
    if lower_profit > 0 and lower_profit < lift:
        return 'ниже заранее выбранной бизнес-значимости'
    if lower_profit > -delta_profit:
        return 'неухудшение не доказывает пользу'
    return 'данных недостаточно'


def _arm(rows, name):
    arm = [row for row in rows if row.get('group') == name]
    for row in arm:
        profit = row.get('profitMinor')
        if profit is not None and (isinstance(profit, bool) or not isinstance(profit, int)):
            raise ValueError('Прибыль заявки должна быть целым числом копеек или пустой')
        if not isinstance(row.get('leaseClosed'), bool):
            raise ValueError('Для каждой заявки нужно да или нет по лизингу')
        followed = row.get('followed')
        if followed is not None and not isinstance(followed, bool):
            raise ValueError('Поле следования совету — да, нет или пусто')
    return arm


def _money_samples(population, rng, by_manager, reps):
    samples = []
    for _ in range(reps):
        drawn = resample(population, rng, by_manager)
        profit, count = _mean(drawn, 'profitMinor')
        samples.append(profit if count else None)
    return [value for value in samples if value is not None]


def _lease_samples(population, rng, by_manager, reps):
    return [_lease_rate(resample(population, rng, by_manager)) for _ in range(reps)]


def evaluate_pilot(rows, policy=None, reps=2000, seed=20261113, include_protocol=True):
    policy = _require_map(policy, POLICY_FIELDS, 'Правило')
    _check_policy(policy)
    if isinstance(reps, bool) or not isinstance(reps, int) or not 200 <= reps <= 10000:
        raise ValueError('Число повторов бутстрепа — от 200 до 10000')
    if isinstance(seed, bool) or not isinstance(seed, int):
        raise ValueError('Зерно генератора должно быть целым')
    if not isinstance(rows, list) or not rows:
        raise ValueError('Для проверки нужны заявки обеих групп')
    advisor, current = _arm(rows, 'advisor'), _arm(rows, 'current')
    unknown = [row for row in rows if row.get('group') not in ('advisor', 'current')]
    if unknown:
        raise ValueError('Группа заявки — советчик или текущий способ')
    managers = [row.get('managerId') for row in rows]
    if any(managers) and not all(managers):
        raise ValueError('Единица распределения задана не у всех заявок')
    by_manager = all(managers)
    comparable = bool(advisor) and bool(current)
    money_established = comparable and all(row.get('profitMinor') is not None for row in advisor + current)
    advisor_view, current_view = _group_view(advisor), _group_view(current)
    method = 'кластерный бутстреп по менеджерам' if by_manager else 'бутстреп заявок'
    profit_interval = profit_lower = profit_lower_one_sided = lease_interval = lease_lower = lease_lower_one_sided = None
    point_delta = None
    if comparable and advisor_view['moneyRows'] and current_view['moneyRows']:
        left_profit, _ = _mean(advisor, 'profitMinor')
        right_profit, _ = _mean(current, 'profitMinor')
        point_delta = left_profit - right_profit
        rng = LCG(seed)
        left_samples = _money_samples([row for row in advisor if row.get('profitMinor') is not None], rng, by_manager, reps)
        right_samples = _money_samples([row for row in current if row.get('profitMinor') is not None], rng, by_manager, reps)
        paired = [a - b for a, b in zip(left_samples, right_samples)]
        if paired:
            profit_lower = _percentile(paired, 1, 40)
            profit_lower_one_sided = _percentile(paired, 1, 20)
            profit_interval = {'low': round_minor(profit_lower), 'high': round_minor(_percentile(paired, 39, 40)),
                               'role': 'двусторонний 95% интервал, нижняя граница — 2,5-й перцентиль'}
        left_lease = _lease_samples(advisor, LCG(seed + 1), by_manager, reps)
        right_lease = _lease_samples(current, LCG(seed + 2), by_manager, reps)
        lease_pairs = [a - b for a, b in zip(left_lease, right_lease)]
        lease_lower = _percentile(lease_pairs, 1, 40)
        lease_lower_one_sided = _percentile(lease_pairs, 1, 20)
        lease_interval = {'low': float(lease_lower), 'high': float(_percentile(lease_pairs, 39, 40)),
                          'role': 'двусторонний 95% интервал, нижняя граница — 2,5-й перцентиль'}
    point_lease = None if not comparable else _lease_rate(advisor) - _lease_rate(current)
    conclusion = conclude(profit_lower, None if lease_lower is None else lease_lower, point_lease, policy, money_established, comparable)
    coverage = None
    if advisor and all('receivedAdvice' in row for row in advisor):
        coverage = sum(1 for row in advisor if row['receivedAdvice']) / len(advisor)
    reasons = {}
    for row in advisor:
        if row.get('followed') is False:
            reason = (row.get('deviationReason') or '').strip() or 'причина не указана'
            reasons[reason] = reasons.get(reason, 0) + 1
    per_protocol = None
    if include_protocol and current and any(row.get('followed') is True for row in advisor):
        protocol_rows = [row for row in advisor if row.get('followed') is True] + current
        per_protocol = evaluate_pilot(protocol_rows, policy, reps, seed, include_protocol=False)
        per_protocol['role'] = 'диагностика, не доказательство эффекта'
    return {
        'methodVersion': METHOD_VERSION,
        'method': method,
        'seed': seed,
        'reps': reps,
        'primary': 'назначенная группа',
        'groups': {'advisor': advisor_view, 'current': current_view},
        'deltaProfitMinor': None if point_delta is None else round_minor(point_delta),
        'reportStatus': 'сценарий',
        'profitBoundRole': 'двусторонний 95% интервал, нижняя граница — 2,5-й перцентиль',
        'profitOneSidedRole': 'односторонний 95%, 5-й перцентиль; в решение о росте не подставляется',
        'profitIntervalMinor': profit_interval,
        'profitLowerMinor': None if profit_lower is None else round_minor(profit_lower),
        'profitLowerOneSidedMinor': None if profit_lower_one_sided is None else round_minor(profit_lower_one_sided),
        'deltaLease': None if not comparable else float(_lease_rate(advisor) - _lease_rate(current)),
        'leaseInterval': lease_interval,
        'leaseLower': None if lease_lower is None else float(lease_lower),
        'leaseLowerOneSided': None if lease_lower_one_sided is None else float(lease_lower_one_sided),
        'moneyEstablished': money_established,
        'conclusion': conclusion,
        'perProtocol': per_protocol,
        'deviations': [{'reason': reason, 'count': count} for reason, count in sorted(reasons.items())],
        'recommendationCoverage': coverage,
        'source': None,
    }


def illustrative_rows(kind):
    """Учебные заявки: лизинг 5000 ₽, услуга 1500 при себестоимости 400, подарок стоит 400.

    Не поток Европлана. kind: gain — лизинг 8/10 и там и там; lease_drop — лизинг советчика 7/10.
    """
    if kind not in ('gain', 'lease_drop'):
        raise ValueError('Учебный пилот — gain или lease_drop')
    lease, paid, gift = 500_000, 110_000, 40_000

    def row(group, profit, closed):
        return {'group': group, 'profitMinor': profit, 'leaseClosed': closed, 'followed': True,
                'managerId': None, 'deviationReason': ''}

    current = ([row('current', lease + paid, True)] * 2 + [row('current', lease - gift, True)] * 4
               + [row('current', lease, True)] * 2 + [row('current', 0, False)] * 2)
    lease_only = 2 if kind == 'lease_drop' else 3
    refused = 3 if kind == 'lease_drop' else 2
    advisor = ([row('advisor', lease + paid, True)] * 4 + [row('advisor', lease - gift, True)]
               + [row('advisor', lease, True)] * lease_only + [row('advisor', 0, False)] * refused)
    return current + advisor


def illustrative_policy():
    return {'agreementFloor': None, 'minCell': None, 'businessLiftMinor': 10_000,
            'deltaProfitMinor': 20_000, 'deltaLease': 0.05}
