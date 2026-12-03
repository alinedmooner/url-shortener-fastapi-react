"""Click tracking, kept off the redirect's critical path.

The redirect answers first; :class:`ClickRecorder` then runs as a FastAPI
background task with **its own session**, because the request's session is
closed by the time background tasks execute.
"""

import hashlib
import hmac
import logging
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.repositories.clicks import ClickRepository

logger = logging.getLogger(__name__)

#: Header values are truncated to this length before storage.
MAX_HEADER_LENGTH = 512


def hash_ip(ip: str, *, salt: str) -> bytes:
    """Pseudonymise an IP address with HMAC-SHA256.

    The same IP and salt always give the same digest (unique visitors can be
    counted), but without the secret salt the digest cannot be matched against
    a list of candidate addresses.

    :param ip: textual IPv4 or IPv6 address.
    :param salt: secret key from ``IP_HASH_SALT``.
    :returns: a 32-byte digest.
    """
    return hmac.new(salt.encode(), ip.encode(), hashlib.sha256).digest()


@dataclass(frozen=True, slots=True)
class Visit:
    """What is known about one redirect request.

    :ivar referrer: ``Referer`` header, if any.
    :ivar user_agent: ``User-Agent`` header, if any.
    :ivar ip: client address, if known.
    """

    referrer: str | None
    user_agent: str | None
    ip: str | None


class ClickRecorder:
    """Persist visits using a dedicated session per visit."""

    def __init__(self, sessionmaker: async_sessionmaker[AsyncSession], *, ip_salt: str) -> None:
        """Configure the recorder.

        :param sessionmaker: factory for new sessions.
        :param ip_salt: secret used by :func:`hash_ip`.
        """
        self._sessionmaker = sessionmaker
        self._ip_salt = ip_salt

    async def record(self, link_id: int, visit: Visit) -> None:
        """Store one click; failures are logged, never raised to the visitor.

        :param link_id: the followed link.
        :param visit: request metadata.
        """
        try:
            async with self._sessionmaker() as session:
                await ClickRepository(session).add(
                    link_id,
                    referrer=_clip(visit.referrer),
                    user_agent=_clip(visit.user_agent),
                    ip_hash=hash_ip(visit.ip, salt=self._ip_salt) if visit.ip else None,
                )
        except Exception:  # pragma: no cover - defensive: analytics must not break redirects
            logger.exception("Could not record click for link %s", link_id)


def _clip(value: str | None) -> str | None:
    """Truncate untrusted header values.

    :param value: raw header value.
    :returns: at most :data:`MAX_HEADER_LENGTH` characters, or ``None``.
    """
    return value[:MAX_HEADER_LENGTH] if value else None
