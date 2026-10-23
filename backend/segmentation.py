"""XopError / #3: pure, deterministic demo-v1 segmentation."""
from fractions import Fraction
from decimal import Decimal, ROUND_HALF_UP

SEGMENT_CODES = ['low', 'medium', 'high', 'insufficient_data']
PARAMETERS = dict(binCount=3, minClientDeals=6, minExtremeBinDeals=2,
                  mediumScoreFrom=0.1, highScoreFrom=0.3)


def bin_index(price, low, high):
    if low == high:
        return 0
    return min(2, (3 * (price - low)) // (high - low))


def segment_clients(deals, _bins=None, parameters=PARAMETERS):
    if not deals:
        return []
    low, high = min(d['priceMinor'] for d in deals), max(d['priceMinor'] for d in deals)
    grouped = {}
    for deal in deals:
        grouped.setdefault(deal['clientId'], []).append(deal)
    output = []
    for client in sorted({d['clientId'] for d in deals}):
        rows = grouped[client]
        reason, score, code = None, None, 'insufficient_data'
        bottom = [d for d in rows if bin_index(d['priceMinor'], low, high) == 0]
        top = [d for d in rows if bin_index(d['priceMinor'], low, high) == 2]
        if len(rows) < parameters['minClientDeals']:
            reason = 'too_few_deals'
        elif low == high:
            reason = 'single_price'
        elif min(len(bottom), len(top)) < parameters['minExtremeBinDeals']:
            reason = 'too_few_extreme_bin_deals'
        else:
            difference = Fraction(sum(d['outcome'] == 'purchase' for d in bottom), len(bottom)) - Fraction(sum(d['outcome'] == 'purchase' for d in top), len(top))
            if difference < 0:
                reason = 'non_monotonic'
            else:
                code = 'high' if difference >= Fraction(str(parameters['highScoreFrom'])) else 'medium' if difference >= Fraction(str(parameters['mediumScoreFrom'])) else 'low'
                score = float((Decimal(difference.numerator)/difference.denominator).quantize(Decimal('0.000001'), rounding=ROUND_HALF_UP))
        output.append(dict(clientId=client, code=code, score=score, reason=reason, dealsCount=len(rows)))
    return output
