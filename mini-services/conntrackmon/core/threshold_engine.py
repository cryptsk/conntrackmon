"""
Threshold Engine Module
Handles threshold checking and alert generation.
"""

from dataclasses import dataclass
from datetime import datetime
from enum import Enum
from typing import Optional
import asyncio
from collections import deque


class AlertLevel(Enum):
    """Alert severity levels."""
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"
    EMERGENCY = "emergency"


@dataclass
class Alert:
    """Represents a threshold alert."""
    level: AlertLevel
    threshold: float
    current_percentage: float
    message: str
    timestamp: datetime
    
    def to_dict(self) -> dict:
        return {
            "level": self.level.value,
            "threshold": self.threshold,
            "current_percentage": round(self.current_percentage, 2),
            "message": self.message,
            "timestamp": self.timestamp.isoformat()
        }


class ThresholdEngine:
    """
    Monitors metrics against defined thresholds and generates alerts.
    
    Thresholds:
    - 70%: Warning
    - 85%: Critical  
    - 95%: Emergency
    """
    
    # Default thresholds
    DEFAULT_THRESHOLDS = {
        70.0: AlertLevel.WARNING,
        85.0: AlertLevel.CRITICAL,
        95.0: AlertLevel.EMERGENCY
    }
    
    def __init__(self, custom_thresholds: Optional[dict[float, AlertLevel]] = None):
        """
        Initialize the threshold engine.
        
        Args:
            custom_thresholds: Optional custom threshold configuration
        """
        self.thresholds = custom_thresholds or self.DEFAULT_THRESHOLDS.copy()
        self.alert_history: deque[Alert] = deque(maxlen=100)  # Keep last 100 alerts
        self._last_alert_level: Optional[AlertLevel] = None
        self._callbacks: list = []
    
    def add_callback(self, callback):
        """Add a callback function to be called on new alerts."""
        self._callbacks.append(callback)
    
    def remove_callback(self, callback):
        """Remove a callback function."""
        if callback in self._callbacks:
            self._callbacks.remove(callback)
    
    async def _notify_callbacks(self, alert: Alert):
        """Notify all registered callbacks of a new alert."""
        for callback in self._callbacks:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(alert)
                else:
                    callback(alert)
            except Exception as e:
                print(f"Callback error: {e}")
    
    def check(self, percentage: float) -> Optional[Alert]:
        """
        Check if the current percentage crosses any threshold.
        
        Args:
            percentage: Current usage percentage
            
        Returns:
            Alert if threshold crossed, None otherwise
        """
        # Find the highest threshold that was crossed
        crossed_threshold = None
        crossed_level = None
        
        for threshold, level in sorted(self.thresholds.items(), reverse=True):
            if percentage >= threshold:
                crossed_threshold = threshold
                crossed_level = level
                break
        
        # Only create alert if level changed (debounce)
        if crossed_level and crossed_level != self._last_alert_level:
            alert = Alert(
                level=crossed_level,
                threshold=crossed_threshold,
                current_percentage=percentage,
                message=self._generate_message(crossed_level, percentage, crossed_threshold),
                timestamp=datetime.now()
            )
            
            self.alert_history.append(alert)
            self._last_alert_level = crossed_level
            
            # Schedule callback notifications
            asyncio.create_task(self._notify_callbacks(alert))
            
            return alert
        
        # Reset last alert level if below all thresholds
        if crossed_level is None:
            self._last_alert_level = None
        
        return None
    
    def _generate_message(self, level: AlertLevel, percentage: float, threshold: float) -> str:
        """Generate a human-readable alert message."""
        messages = {
            AlertLevel.WARNING: f"Connection tracking table usage at {percentage:.1f}% (warning threshold: {threshold}%)",
            AlertLevel.CRITICAL: f"Connection tracking table usage at {percentage:.1f}% (critical threshold: {threshold}%)",
            AlertLevel.EMERGENCY: f"Connection tracking table near exhaustion at {percentage:.1f}% (emergency threshold: {threshold}%)"
        }
        return messages.get(level, f"Alert: {percentage:.1f}% usage")
    
    def get_status_level(self, percentage: float) -> AlertLevel:
        """Get the current status level based on percentage."""
        for threshold, level in sorted(self.thresholds.items(), reverse=True):
            if percentage >= threshold:
                return level
        return AlertLevel.INFO
    
    def get_recent_alerts(self, count: int = 10) -> list[Alert]:
        """Get the most recent alerts."""
        return list(self.alert_history)[-count:]
    
    def get_all_alerts(self) -> list[Alert]:
        """Get all stored alerts."""
        return list(self.alert_history)
    
    def clear_alerts(self):
        """Clear alert history."""
        self.alert_history.clear()
        self._last_alert_level = None
    
    def get_threshold_config(self) -> dict:
        """Get current threshold configuration."""
        return {
            "thresholds": {str(k): v.value for k, v in self.thresholds.items()},
            "alert_count": len(self.alert_history)
        }
    
    def update_thresholds(self, new_thresholds: dict[float, AlertLevel]):
        """Update threshold configuration."""
        self.thresholds = new_thresholds
