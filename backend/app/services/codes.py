"""Short-code generation (**Strategy** pattern) and custom alias rules.

Codes are derived from the link's numeric id with Sqids: unique by construction,
no retry loop, 6+ characters, and non-sequential thanks to a shuffled alphabet.
Sqids is obfuscation, not encryption: codes must not protect secrets.
"""

import re
from typing import Protocol

from sqids import Sqids

from app.core.errors import InvalidAliasError

#: Allowed shape of a custom alias.
ALIAS_PATTERN = re.compile(r"[A-Za-z0-9_-]{4,32}")

#: Words that collide with application routes, compared case-insensitively.
RESERVED_WORDS = frozenset(
    {"api", "docs", "redoc", "openapi", "health", "admin", "static", "assets", "login", "stats"}
)


class CodeGenerator(Protocol):
    """Strategy interface that maps link ids to public codes and back."""

    def code_for(self, link_id: int) -> str:
        """Encode a link id.

        :param link_id: positive database id.
        :returns: the public code for that id.
        """
        ...

    def id_for(self, code: str) -> int | None:
        """Decode a code produced by :meth:`code_for`.

        :param code: candidate code.
        :returns: the id, or ``None`` if this strategy could not have produced it.
        """
        ...


class SqidsCodeGenerator:
    """:class:`CodeGenerator` backed by Sqids.

    Never change the alphabet or minimum length of a running deployment: future
    codes would change and alias checks would stop protecting the code space.
    """

    def __init__(self, alphabet: str, min_length: int) -> None:
        """Configure the encoder.

        :param alphabet: unique characters, shuffled once per deployment.
        :param min_length: minimum code length; codes grow past it as ids grow.
        """
        self._sqids = Sqids(alphabet=alphabet, min_length=min_length)

    def code_for(self, link_id: int) -> str:
        """Encode a link id.

        :param link_id: positive database id.
        :returns: the public code for that id.
        """
        return str(self._sqids.encode([link_id]))

    def id_for(self, code: str) -> int | None:
        """Decode a code, accepting only canonical encodings of a single id.

        :param code: candidate code.
        :returns: the id, or ``None`` if :meth:`code_for` never returns ``code``.
        """
        ids: list[int] = self._sqids.decode(code)
        if len(ids) != 1:
            return None
        try:
            canonical = self.code_for(ids[0])
        except ValueError:  # decoded value exceeds the 64-bit range Sqids encodes
            return None
        return ids[0] if canonical == code else None


class AliasPolicy:
    """Rules a user-chosen alias must satisfy."""

    def __init__(self, generator: CodeGenerator) -> None:
        """Bind the policy to the generator whose code space it protects.

        :param generator: the active code generation strategy.
        """
        self._generator = generator

    def validate(self, alias: str) -> None:
        """Check an alias before it is stored.

        :param alias: the requested alias.
        :raises InvalidAliasError: if the alias is malformed, a reserved word,
            or a code the generator could produce for some future link.
        """
        if not ALIAS_PATTERN.fullmatch(alias):
            msg = "Use 4 to 32 letters, digits, hyphens or underscores."
            raise InvalidAliasError(msg)
        if alias.lower() in RESERVED_WORDS or self._generator.id_for(alias) is not None:
            msg = "That alias is reserved. Try another one."
            raise InvalidAliasError(msg)
