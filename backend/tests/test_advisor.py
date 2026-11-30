"""Проверка советчика Р3 без базы и без чисел Европлана."""
import unittest

from backend.modules.analytics.advisor import (
    LCG, advise, conclude, evaluate_pilot, illustrative_policy, illustrative_rows,
    lesson_deals, lesson_economics, lesson_policy, resample,
)
from backend.modules.analytics.fitness import apply_scaler, assert_deal_split, fit_scaler, reject_future_features


class AdvisorTest(unittest.TestCase):
    def test_lesson_keeps_exact_prices_and_does_not_block(self):
        result = advise(lesson_deals(), lesson_economics(), lesson_policy())
        prices = [row['priceMinor'] for row in result['cells']]
        self.assertEqual(prices, [100000, 150000, 200000])
        self.assertNotIn(125000, prices)
        self.assertFalse(result['blocksDeal'])
        self.assertFalse(result['rewritesOffer'])
        self.assertFalse(result['causalPriceEffect'])
        self.assertEqual(result['startingPriceMinor'], 100000)
        self.assertEqual(result['simpleAlternativePriceMinor'], 200000)
        self.assertEqual(result['ceilingPriceMinor'], 100000)
        self.assertFalse(result['ceilingIsDecision'])
        self.assertEqual(result['status'], 'scenario')
        self.assertEqual(result['mode'], 'scenario')
        self.assertFalse(result['verifiedModel'])
        self.assertEqual(result['forecast']['status'], 'withheld')
        self.assertEqual(result['moneyStatus'], 'established')
        self.assertEqual(result['personalization']['status'], 'unavailable')
        self.assertIsNone(result['personalization']['beatsSimpleAlternative'])
        self.assertEqual(result['gift']['serviceMinor'], -40000)
        self.assertEqual(result['gift']['leaseMinor'], 0)
        self.assertEqual(result['gift']['profitMinor'], -40000)
        self.assertEqual(result['concession']['priceMinor'], 50000)
        self.assertIsNone(result['concession']['agreementRate'])
        self.assertEqual(result['upperPriceRole'], 'исследуемая граница наблюдения, не гарантированный отказ')
        self.assertEqual(result['ceilingRole'], 'верхняя цена, проходящая заданный вероятностный критерий; не цена гарантированного отказа')
        below = next(row for row in result['cells'] if row['priceMinor'] == 100000)
        self.assertLess(below['expectedProfitMinor'], result['cells'][-1]['expectedProfitMinor'])

    def test_missing_cost_does_not_become_zero(self):
        economics = lesson_economics()
        economics['serviceCostMinor'] = None
        result = advise(lesson_deals(), economics, lesson_policy())
        self.assertEqual(result['moneyStatus'], 'not_established')
        self.assertIsNone(result['startingPriceMinor'])
        self.assertTrue(all(row['expectedProfitMinor'] is None for row in result['cells']))
        self.assertIn('serviceCostMinor', result['missingMoney'])

    def test_price_below_cost_stays_visible(self):
        deals = [{'priceMinor': 10000, 'outcome': 'purchase'} for _ in range(5)]
        deals += [{'priceMinor': 80000, 'outcome': 'purchase'}]
        economics = lesson_economics()
        economics['dealerMinMinor'] = None
        economics['dealerMaxMinor'] = None
        result = advise(deals, economics, {'agreementFloor': None, 'minCell': None})
        self.assertEqual(len(result['cells']), 2)
        self.assertTrue(result['cells'][0]['belowCostAnchor'])
        self.assertFalse(result['blocksDeal'])
        self.assertEqual(result['status'], 'scenario')

    def test_four_prices_are_not_folded_into_three_bins(self):
        deals = [{'priceMinor': price, 'outcome': 'purchase'} for price in (100, 200, 300, 400)]
        result = advise(deals, lesson_economics(), lesson_policy())
        self.assertEqual(len(result['cells']), 4)

    def test_concession_without_own_cell_does_not_borrow_a_rate(self):
        deals = [{'priceMinor': 100000, 'outcome': 'purchase'} for _ in range(10)]
        economics = lesson_economics()
        economics['concessionMinor'] = 10000
        policy = dict(lesson_policy())
        policy['minCell'] = 1
        result = advise(deals, economics, policy)
        self.assertEqual(result['concession']['priceMinor'], 90000)
        self.assertIsNone(result['concession']['agreementRate'])

    def test_wilson_bounds_cover_the_rate(self):
        result = advise(lesson_deals(), lesson_economics(), lesson_policy())
        for row in result['cells']:
            self.assertLessEqual(row['wilsonLow'], row['agreementRate'])
            self.assertLessEqual(row['agreementRate'], row['wilsonHigh'])
            self.assertLessEqual(row['wilsonLowerOneSided'], row['agreementRate'])
            self.assertGreaterEqual(row['wilsonLowerOneSided'], row['wilsonLow'])

    def test_decision_rule(self):
        policy = illustrative_policy()
        self.assertEqual(conclude(None, None, None, policy, True, False), 'данных недостаточно')
        self.assertEqual(conclude(None, None, None, policy, False, True), 'деньги по всему потоку не установлены')
        empty = {'agreementFloor': None, 'minCell': None, 'businessLiftMinor': None, 'deltaProfitMinor': None, 'deltaLease': None}
        self.assertEqual(conclude(1, 0, 0, empty, True, True), 'допуски не заданы')
        self.assertEqual(conclude(20_000, 0, 0, policy, True, True), 'рост прибыли при защите конверсии')
        self.assertEqual(conclude(5_000, 0, 0, policy, True, True), 'ниже заранее выбранной бизнес-значимости')
        self.assertEqual(conclude(-1_000, 0, 0, policy, True, True), 'неухудшение не доказывает пользу')
        self.assertEqual(conclude(-30_000, 0, 0, policy, True, True), 'данных недостаточно')
        self.assertEqual(conclude(20_000, -0.2, -0.2, policy, True, True), 'защита конверсии не пройдена')
        self.assertEqual(conclude(20_000, -0.2, 0, policy, True, True), 'данных недостаточно')

    def test_illustrative_means_and_lease_drop_is_not_a_profit_win(self):
        policy = illustrative_policy()
        gain = evaluate_pilot(illustrative_rows('gain'), policy, reps=400, seed=7)
        drop = evaluate_pilot(illustrative_rows('lease_drop'), policy, reps=400, seed=7)
        self.assertEqual(gain['groups']['current']['meanProfitMinor'], 406000)
        self.assertEqual(gain['groups']['advisor']['meanProfitMinor'], 440000)
        self.assertEqual(gain['deltaProfitMinor'], 34000)
        self.assertEqual(gain['deltaLease'], 0)
        self.assertEqual(drop['groups']['advisor']['meanProfitMinor'], 390000)
        self.assertEqual(drop['deltaProfitMinor'], -16000)
        self.assertAlmostEqual(drop['deltaLease'], -0.1)
        self.assertNotEqual(drop['conclusion'], 'рост прибыли при защите конверсии')
        self.assertEqual(gain['conclusion'], 'данных недостаточно')
        self.assertEqual(drop['conclusion'], 'защита конверсии не пройдена')
        self.assertEqual(gain['primary'], 'назначенная группа')
        self.assertEqual(gain['reportStatus'], 'сценарий')
        self.assertEqual(gain['profitLowerMinor'], gain['profitIntervalMinor']['low'])
        self.assertNotEqual(gain['reportStatus'], 'результат пилота')
        self.assertEqual(gain['perProtocol']['role'], 'диагностика, не доказательство эффекта')

    def test_primary_keeps_rows_that_did_not_follow(self):
        rows = []
        for _ in range(20):
            rows.append({'group': 'current', 'profitMinor': 100, 'leaseClosed': True, 'followed': None, 'managerId': None})
        for _ in range(10):
            rows.append({'group': 'advisor', 'profitMinor': 1000, 'leaseClosed': True, 'followed': True, 'managerId': None})
        for _ in range(10):
            rows.append({'group': 'advisor', 'profitMinor': 0, 'leaseClosed': True, 'followed': False,
                         'managerId': None, 'deviationReason': 'изменил цену'})
        policy = illustrative_policy()
        result = evaluate_pilot(rows, policy, reps=200, seed=3)
        self.assertEqual(result['groups']['advisor']['meanProfitMinor'], 500)
        self.assertEqual(result['perProtocol']['groups']['advisor']['meanProfitMinor'], 1000)
        self.assertEqual(result['deviations'], [{'reason': 'изменил цену', 'count': 10}])
        self.assertNotEqual(result['deltaProfitMinor'], result['perProtocol']['deltaProfitMinor'])

    def test_missing_profit_blocks_a_full_flow_claim(self):
        rows = [
            {'group': 'advisor', 'profitMinor': 100, 'leaseClosed': True},
            {'group': 'advisor', 'profitMinor': None, 'leaseClosed': True},
            {'group': 'current', 'profitMinor': 50, 'leaseClosed': True},
            {'group': 'current', 'profitMinor': 50, 'leaseClosed': False},
        ]
        result = evaluate_pilot(rows, illustrative_policy(), reps=200, seed=1)
        self.assertFalse(result['moneyEstablished'])
        self.assertEqual(result['conclusion'], 'деньги по всему потоку не установлены')

    def test_cluster_draw_keeps_a_manager_whole(self):
        rows = [
            {'managerId': 'a', 'profitMinor': 0},
            {'managerId': 'b', 'profitMinor': 100},
            {'managerId': 'b', 'profitMinor': 100},
        ]
        rng = LCG(1)
        rng.below = lambda _count: 0
        sample = resample(rows, rng, True)
        self.assertEqual([row['managerId'] for row in sample], ['a', 'a'])

    def test_refusal_stays_in_the_rate_and_pay_is_once(self):
        deals = [{'priceMinor': 1000, 'outcome': 'purchase'}, {'priceMinor': 1000, 'outcome': 'refusal'}]
        economics = {'leaseMarginMinor': 500, 'serviceCostMinor': 100, 'giftCostMinor': 40,
                     'managerPayMinor': 50, 'checkCostMinor': 10, 'dealerMinMinor': None, 'dealerMaxMinor': None,
                     'concessionMinor': None, 'leaseLink': 'fixed', 'qLeaseWithService': None,
                     'qLeaseOnly': None, 'qWalkAway': None}
        result = advise(deals, economics, {'agreementFloor': None, 'minCell': 1})
        self.assertEqual(result['cells'][0]['agreementRate'], 0.5)
        self.assertEqual(result['cells'][0]['expectedProfitMinor'], 890)
        self.assertEqual(result['gift']['profitMinor'], 400)
        self.assertEqual(result['gift']['payMinor'], -50)
        self.assertEqual(result['gift']['serviceMinor'], -40)

    def test_unset_lease_link_does_not_add_lease_margin(self):
        deals = [{'priceMinor': 1000, 'outcome': 'purchase'}]
        economics = lesson_economics()
        economics['leaseMarginMinor'] = 5000
        economics['leaseLink'] = None
        result = advise(deals, economics, {'agreementFloor': None, 'minCell': 1})
        economics['leaseLink'] = 'fixed'
        fixed = advise(deals, economics, {'agreementFloor': None, 'minCell': 1})
        self.assertEqual(fixed['cells'][0]['expectedProfitMinor'] - result['cells'][0]['expectedProfitMinor'], 5000)

    def test_outcome_shares_sum_to_one_and_do_not_invent_a_third_state(self):
        deals = [{'priceMinor': 1000, 'outcome': 'purchase'} for _ in range(4)]
        deals += [{'priceMinor': 1000, 'outcome': 'refusal'}]
        economics = lesson_economics()
        economics['leaseLink'] = 'depends'
        economics['leaseMarginMinor'] = 1000
        economics['qLeaseWithService'] = 0.5
        economics['qLeaseOnly'] = 0.5
        economics['qWalkAway'] = 0.2
        with self.assertRaises(ValueError):
            advise(deals, economics, {'agreementFloor': None, 'minCell': 1})

    def test_empty_support_does_not_invent_a_price(self):
        deals = [{'priceMinor': 1000, 'outcome': 'purchase'}, {'priceMinor': 5000, 'outcome': 'refusal'}]
        result = advise(deals, lesson_economics(), {'agreementFloor': 0.9, 'minCell': 1})
        self.assertIsNone(result['startingPriceMinor'])
        self.assertFalse(result['blocksDeal'])

    def test_future_features_and_deal_split_and_scaler(self):
        with self.assertRaises(ValueError):
            reject_future_features(['termMonths', 'outcome'])
        with self.assertRaises(ValueError):
            assert_deal_split(['a'], ['a'])
        stats = fit_scaler([{'age': 10}, {'age': 30}], 'age')
        self.assertEqual(stats['trainedOn'], 2)
        self.assertEqual(apply_scaler(20, stats), 0)

    def test_lcg_sequence_is_stable(self):
        rng = LCG(20261113)
        self.assertEqual([rng.below(10) for _ in range(5)], [6, 3, 6, 9, 2])


if __name__ == '__main__':
    unittest.main()
