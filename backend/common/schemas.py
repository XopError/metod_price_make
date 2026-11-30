from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo
import re

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from pydantic.alias_generators import to_camel

SegmentCode = Literal['low', 'medium', 'high', 'insufficient_data']
IntPrice = Annotated[int, Field(strict=True, ge=1, le=10**12)]
Term = Annotated[int, Field(ge=1, le=120)]


class DTO(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True,
                              extra='forbid', str_strip_whitespace=True)


class Scope(DTO):
    product_key: str = Field(min_length=1, max_length=64)
    term_months: Term
    currency: Literal['RUB']
    date_from: date | None = None
    date_to: date | None = None

    @field_validator('date_from', 'date_to', mode='before')
    @classmethod
    def iso_dates(cls, value):
        if value is not None and not isinstance(value, date) and (not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value)):
            raise ValueError('Дата должна иметь формат YYYY-MM-DD')
        return value

    @model_validator(mode='after')
    def dates(self):
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError('Начало периода позже конца')
        return self

    def public(self):
        return self.model_dump(by_alias=True, mode='json', exclude_none=True)


class PageQuery(DTO):
    offset: int = Field(default=0, ge=0)
    limit: int = Field(default=50, ge=1, le=100)


class ClientQuery(PageQuery):
    search: str = Field(default='', max_length=120)


class EmptyQuery(DTO):
    pass


class ClientCreate(DTO):
    display_name: str = Field(min_length=1, max_length=120)


class DealCreate(DTO):
    client_id: UUID
    product_key: str = Field(min_length=1, max_length=64)
    term_months: Annotated[int, Field(strict=True, ge=1, le=120)]
    currency: Literal['RUB']
    price_minor: IntPrice
    outcome: Literal['purchase', 'refusal']
    occurred_on: date
    comment: str = Field(default='', max_length=1000)

    @field_validator('occurred_on', mode='before')
    @classmethod
    def iso_date(cls, value):
        if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
            raise ValueError('Дата должна иметь формат YYYY-MM-DD')
        return value

    @field_validator('occurred_on')
    @classmethod
    def not_future(cls, value):
        if value > datetime.now(ZoneInfo('Europe/Moscow')).date():
            raise ValueError('Дата сделки не может быть в будущем')
        return value


class DealQuery(Scope, ClientQuery):
    outcome: Literal['purchase', 'refusal'] | None = None
    segment_code: SegmentCode | None = None
    price_from_minor: IntPrice | None = None
    price_to_minor: IntPrice | None = None
    sort_by: Literal['occurredOn','createdAt','priceMinor','client','outcome'] = 'occurredOn'
    direction: Literal['asc','desc'] = 'desc'

    @model_validator(mode='after')
    def prices(self):
        if self.price_from_minor and self.price_to_minor and self.price_from_minor > self.price_to_minor:
            raise ValueError('Минимальная цена больше максимальной')
        return self

    @field_validator('price_from_minor', 'price_to_minor', mode='before')
    @classmethod
    def query_price(cls, value):
        # Query strings contain strings, unlike the strict POST body.
        return int(value) if isinstance(value, str) and value.isascii() and value.isdecimal() else value


class SegmentQuery(Scope, PageQuery):
    pass


class DealUpdate(DealCreate):
    expected_version: Annotated[int, Field(strict=True, ge=1)]


class VersionQuery(DTO):
    expected_version: int = Field(ge=1)


class CompareQuery(Scope):
    segment_code: list[SegmentCode] | None = None
    sort_by: Literal['purchaseRate', 'averagePriceMinor', 'dealsCount'] = 'purchaseRate'
    direction: Literal['asc', 'desc'] = 'desc'

    @model_validator(mode='after')
    def groups(self):
        if self.segment_code is not None and not (2 <= len(self.segment_code) <= 4 and len(set(self.segment_code)) == len(self.segment_code)):
            raise ValueError('Выберите от двух до четырёх разных сегментов')
        return self


def scope_of(query):
    return Scope(**{name: getattr(query, name) for name in Scope.model_fields})


class EconomicsInput(DTO):
    lease_margin_minor: int | None = None
    service_cost_minor: int | None = None
    gift_cost_minor: int | None = None
    manager_pay_minor: int | None = None
    check_cost_minor: int | None = None
    dealer_min_minor: int | None = None
    dealer_max_minor: int | None = None
    concession_minor: int | None = None
    lease_link: Literal['fixed', 'depends'] | None = None
    q_lease_with_service: Annotated[float, Field(ge=0, le=1)] | None = None
    q_lease_only: Annotated[float, Field(ge=0, le=1)] | None = None
    q_walk_away: Annotated[float, Field(ge=0, le=1)] | None = None


class PolicyInput(DTO):
    agreement_floor: float | None = None
    min_cell: int | None = None
    business_lift_minor: int | None = None
    delta_profit_minor: int | None = None
    delta_lease: float | None = None


class AdviceRequest(DTO):
    scope: Scope
    economics: EconomicsInput = Field(default_factory=EconomicsInput)
    policy: PolicyInput = Field(default_factory=PolicyInput)


class PilotRowIn(DTO):
    group: Literal['advisor', 'current']
    profit_minor: int | None = None
    lease_closed: bool
    followed: bool | None = None
    manager_id: str | None = Field(default=None, max_length=64)
    deviation_reason: str = Field(default='', max_length=300)
    received_advice: bool | None = None


class PilotRequest(DTO):
    rows: list[PilotRowIn] = Field(min_length=1, max_length=20000)
    policy: PolicyInput = Field(default_factory=PolicyInput)
    reps: int = Field(default=2000, ge=200, le=10000)
    seed: int = 20261113


class AdviceOutcomeIn(DTO):
    final_price_minor: IntPrice
    reason: str = Field(min_length=1, max_length=300)
    note: str = Field(default='', max_length=1000)
