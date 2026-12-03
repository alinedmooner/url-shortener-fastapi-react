"""Tests for short-code generation and custom alias rules."""

import pytest
from app.core.errors import InvalidAliasError
from app.services.codes import AliasPolicy, SqidsCodeGenerator

from app.core.config import DEFAULT_ALPHABET


@pytest.fixture
def generator() -> SqidsCodeGenerator:
    """Build a generator configured like development.

    :returns: the code generator under test.
    """
    return SqidsCodeGenerator(alphabet=DEFAULT_ALPHABET, min_length=6)


def test_codes_have_the_minimum_length(generator: SqidsCodeGenerator) -> None:
    """Small ids still produce codes of at least ``min_length`` characters."""
    assert len(generator.code_for(1)) >= 6


def test_codes_are_deterministic_and_reversible(generator: SqidsCodeGenerator) -> None:
    """The same id always maps to the same code, and the code decodes back."""
    code = generator.code_for(42)

    assert generator.code_for(42) == code
    assert generator.id_for(code) == 42


def test_distinct_ids_give_distinct_codes(generator: SqidsCodeGenerator) -> None:
    """Codes are collision-free by construction."""
    codes = {generator.code_for(i) for i in range(1, 2001)}

    assert len(codes) == 2000


def test_codes_do_not_look_sequential(generator: SqidsCodeGenerator) -> None:
    """A shuffled alphabet hides the order of consecutive ids."""
    assert generator.code_for(1)[:3] != generator.code_for(2)[:3]


@pytest.fixture
def policy(generator: SqidsCodeGenerator) -> AliasPolicy:
    """Build alias rules bound to the development generator.

    :param generator: generator whose code space aliases must avoid.
    :returns: the alias policy under test.
    """
    return AliasPolicy(generator)


@pytest.mark.parametrize("alias", ["my-link", "launch_2026", "Docs4u", "a" * 32])
def test_valid_aliases_are_accepted(policy: AliasPolicy, alias: str) -> None:
    """Letters, digits, ``-`` and ``_`` between 4 and 32 characters pass."""
    policy.validate(alias)


@pytest.mark.parametrize("alias", ["abc", "a" * 33, "has space", "slash/es", "ñandú", "dot.ted"])
def test_malformed_aliases_are_rejected(policy: AliasPolicy, alias: str) -> None:
    """Anything outside ``[A-Za-z0-9_-]{4,32}`` is rejected."""
    with pytest.raises(InvalidAliasError, match="4 to 32"):
        policy.validate(alias)


@pytest.mark.parametrize("alias", ["docs", "health", "Admin", "ASSETS", "redoc", "openapi"])
def test_reserved_words_are_rejected(policy: AliasPolicy, alias: str) -> None:
    """Route names cannot be claimed as aliases, whatever their case."""
    with pytest.raises(InvalidAliasError, match="reserved"):
        policy.validate(alias)


def test_alias_that_a_generated_code_could_take_is_rejected(
    policy: AliasPolicy, generator: SqidsCodeGenerator
) -> None:
    """Aliases never squat the generated code space."""
    future_code = generator.code_for(10_000_000)

    with pytest.raises(InvalidAliasError, match="reserved"):
        policy.validate(future_code)
