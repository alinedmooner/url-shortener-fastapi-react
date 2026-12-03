"""Value objects shared by services and adapters."""

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True, slots=True)
class ResolvedLink:
    """The minimum needed to redirect and record a click.

    :ivar link_id: id of the link, for click tracking.
    :ivar target_url: where to send the visitor.
    :ivar expires_at: expiry instant, if any (bounds cache lifetimes).
    """

    link_id: int
    target_url: str
    expires_at: datetime | None
