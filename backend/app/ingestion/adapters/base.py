"""Replaceable feed adapter interface for simulated and organizer-sandbox feeds."""

from __future__ import annotations

from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class MediaPayload(BaseModel):
    media_type: str
    file_path: str
    metadata: Dict[str, Any] = Field(default_factory=dict)


class NormalizedFeedEvent(BaseModel):
    """Canonical event payload emitted by any feed adapter into SENTINEL."""

    external_id: str
    feed_name: str
    feed_type: str  # social | messaging | video
    content_type: str  # text | image | video | audio | mixed
    source_handle: str
    caption_text: str = ""
    language: str = "en"
    source_timestamp: Optional[datetime] = None
    observed_timestamp: datetime
    priority: str = "normal"
    is_synthetic: bool = True
    scenario_id: Optional[str] = None
    ground_truth_label: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    media: List[MediaPayload] = Field(default_factory=list)


class BaseFeedAdapter(ABC):
    """Interface allowing organizer sandbox feeds to replace simulated feeds seamlessly."""

    adapter_name: str
    feed_type: str

    @abstractmethod
    def poll_events(self, limit: int = 20, seed: Optional[int] = None) -> List[NormalizedFeedEvent]:
        """Retrieve normalized events from the source feed."""

    @abstractmethod
    def health_check(self) -> Dict[str, Any]:
        """Return adapter readiness metadata."""


class SimulatedSocialAdapter(BaseFeedAdapter):
    adapter_name = "simulated-social-v1"
    feed_type = "social"

    def poll_events(self, limit: int = 20, seed: Optional[int] = None) -> List[NormalizedFeedEvent]:
        from simulator.generator import generate_scenario_events

        events = generate_scenario_events(seed=seed)
        return [e for e in events if e.feed_type == "social"][:limit]

    def health_check(self) -> Dict[str, Any]:
        return {"adapter": self.adapter_name, "feed_type": self.feed_type, "status": "ready", "synthetic": True}


class SimulatedMessagingAdapter(BaseFeedAdapter):
    adapter_name = "simulated-messaging-v1"
    feed_type = "messaging"

    def poll_events(self, limit: int = 20, seed: Optional[int] = None) -> List[NormalizedFeedEvent]:
        from simulator.generator import generate_scenario_events

        events = generate_scenario_events(seed=seed)
        return [e for e in events if e.feed_type == "messaging"][:limit]

    def health_check(self) -> Dict[str, Any]:
        return {"adapter": self.adapter_name, "feed_type": self.feed_type, "status": "ready", "synthetic": True}


class SimulatedVideoAdapter(BaseFeedAdapter):
    adapter_name = "simulated-video-v1"
    feed_type = "video"

    def poll_events(self, limit: int = 20, seed: Optional[int] = None) -> List[NormalizedFeedEvent]:
        from simulator.generator import generate_scenario_events

        events = generate_scenario_events(seed=seed)
        return [e for e in events if e.feed_type == "video"][:limit]

    def health_check(self) -> Dict[str, Any]:
        return {"adapter": self.adapter_name, "feed_type": self.feed_type, "status": "ready", "synthetic": True}


class OrganizerSandboxAdapter(BaseFeedAdapter):
    """Drop-in adapter slot for Shaastra 2027 / IIT Madras organizer sandbox JSON feeds."""

    adapter_name = "organizer-sandbox-json"
    feed_type = "social"

    def __init__(self, feed_items: Optional[List[Dict[str, Any]]] = None) -> None:
        self._items = feed_items or []

    def validate_batch(
        self, raw_items: List[Dict[str, Any]]
    ) -> tuple[List[NormalizedFeedEvent], List[Dict[str, Any]]]:
        """Validate organizer-supplied event payloads individually without failing the whole batch."""
        valid: List[NormalizedFeedEvent] = []
        errors: List[Dict[str, Any]] = []
        for idx, item in enumerate(raw_items):
            try:
                normalized = NormalizedFeedEvent(**item)
                valid.append(normalized)
            except Exception as exc:
                errors.append({"index": idx, "external_id": item.get("external_id"), "error": str(exc)})
        return valid, errors

    def poll_events(self, limit: int = 20, seed: Optional[int] = None) -> List[NormalizedFeedEvent]:
        valid, _ = self.validate_batch(self._items[:limit])
        return valid

    def health_check(self) -> Dict[str, Any]:
        return {
            "adapter": self.adapter_name,
            "feed_type": self.feed_type,
            "status": "standby" if not self._items else "ready",
            "queued_items": len(self._items),
            "synthetic": False,
        }
