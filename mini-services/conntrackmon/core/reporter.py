"""
Reporter Module
Generates reports and exports data in various formats.
"""

import json
from datetime import datetime
from typing import Optional
from io import StringIO

from .metrics_reader import ConnTrackMetrics
from .threshold_engine import Alert, AlertLevel


class Reporter:
    """
    Generates reports and exports data in various formats.
    """
    
    @staticmethod
    def format_status(metrics: ConnTrackMetrics, alerts: list[Alert]) -> str:
        """Format a human-readable status report."""
        lines = [
            "═" * 50,
            "  CRYPTSK ConnTrack Monitor - Status Report",
            "═" * 50,
            "",
            f"  Timestamp: {metrics.timestamp.strftime('%Y-%m-%d %H:%M:%S')}",
            "",
            "  Connection Tracking Table:",
            f"    Current Entries:  {metrics.current_count:,}",
            f"    Maximum Capacity: {metrics.max_count:,}",
            f"    Usage:            {metrics.usage_percentage:.2f}%",
            "",
        ]
        
        # Add status indicator
        if metrics.usage_percentage >= 95:
            status = "🔴 EMERGENCY - Near Exhaustion"
        elif metrics.usage_percentage >= 85:
            status = "🟠 CRITICAL - High Usage"
        elif metrics.usage_percentage >= 70:
            status = "🟡 WARNING - Elevated Usage"
        else:
            status = "🟢 OK - Normal Usage"
        
        lines.append(f"  Status: {status}")
        lines.append("")
        
        if metrics.error:
            lines.append(f"  ⚠ Error: {metrics.error}")
            lines.append("")
        
        if alerts:
            lines.append("  Recent Alerts:")
            for alert in alerts[-5:]:
                level_icon = {
                    AlertLevel.WARNING: "🟡",
                    AlertLevel.CRITICAL: "🟠",
                    AlertLevel.EMERGENCY: "🔴"
                }.get(alert.level, "⚪")
                lines.append(f"    {level_icon} [{alert.timestamp.strftime('%H:%M:%S')}] {alert.message}")
            lines.append("")
        
        lines.append("═" * 50)
        return "\n".join(lines)
    
    @staticmethod
    def to_json(metrics: ConnTrackMetrics, alerts: list[Alert], indent: int = 2) -> str:
        """Export data as JSON."""
        data = {
            "report": {
                "generated_at": datetime.now().isoformat(),
                "tool": "CRYPTSK ConnTrack Monitor",
                "version": "1.0.0"
            },
            "metrics": metrics.to_dict(),
            "alerts": [alert.to_dict() for alert in alerts],
            "thresholds": {
                "warning": 70.0,
                "critical": 85.0,
                "emergency": 95.0
            }
        }
        return json.dumps(data, indent=indent)
    
    @staticmethod
    def to_csv(metrics: ConnTrackMetrics, alerts: list[Alert]) -> str:
        """Export data as CSV."""
        output = StringIO()
        
        # Metrics section
        output.write("Connection Tracking Metrics\n")
        output.write("timestamp,current_count,max_count,usage_percentage\n")
        output.write(f"{metrics.timestamp.isoformat()},{metrics.current_count},{metrics.max_count},{metrics.usage_percentage:.2f}\n")
        output.write("\n")
        
        # Alerts section
        if alerts:
            output.write("Alert History\n")
            output.write("timestamp,level,threshold,current_percentage,message\n")
            for alert in alerts:
                output.write(f"{alert.timestamp.isoformat()},{alert.level.value},{alert.threshold},{alert.current_percentage:.2f},\"{alert.message}\"\n")
        
        return output.getvalue()
    
    @staticmethod
    def format_monitor_line(metrics: ConnTrackMetrics) -> str:
        """Format a single line for continuous monitoring."""
        bar_length = 30
        filled = int((metrics.usage_percentage / 100) * bar_length)
        bar = "█" * filled + "░" * (bar_length - filled)
        
        status_icon = "🟢"
        if metrics.usage_percentage >= 95:
            status_icon = "🔴"
        elif metrics.usage_percentage >= 85:
            status_icon = "🟠"
        elif metrics.usage_percentage >= 70:
            status_icon = "🟡"
        
        return f"{status_icon} [{bar}] {metrics.usage_percentage:6.2f}% | {metrics.current_count:>7,} / {metrics.max_count:,}"
    
    @staticmethod
    def format_alert(alert: Alert) -> str:
        """Format a single alert for display."""
        level_styles = {
            AlertLevel.INFO: ("ℹ️", "\033[94m"),
            AlertLevel.WARNING: ("⚠️", "\033[93m"),
            AlertLevel.CRITICAL: ("🔥", "\033[91m"),
            AlertLevel.EMERGENCY: ("🚨", "\033[95m")
        }
        
        icon, color = level_styles.get(alert.level, ("", ""))
        reset = "\033[0m"
        
        return f"{color}{icon} [{alert.level.value.upper()}]{reset} {alert.message}"
