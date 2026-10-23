"""Participant 2: basic indicators, independent of API and storage."""
from decimal import Decimal,ROUND_HALF_UP


def metrics(deals):
    count=len(deals);purchases=sum(d['outcome']=='purchase' for d in deals)
    def rate(value):return float((Decimal(value)/count).quantize(Decimal('0.000001'),rounding=ROUND_HALF_UP)) if count else None
    return dict(clientsCount=len({d['clientId'] for d in deals}),dealsCount=count,
        purchasesCount=purchases,refusalsCount=count-purchases,purchaseRate=rate(purchases),refusalRate=rate(count-purchases),
        averagePriceMinor=int((Decimal(sum(d['priceMinor'] for d in deals))/count).quantize(Decimal('1'),rounding=ROUND_HALF_UP)) if count else None)
