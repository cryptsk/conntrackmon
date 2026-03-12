"""
Metrics Reader Module
Reads connection tracking table metrics from /proc filesystem.
"""

import os
import re
from dataclasses import dataclass
from datetime import datetime
from typing import Optional
import random


@dataclass
class ConnTrackMetrics:
    """Connection tracking table metrics."""
    current_count: int
    max_count: int
    usage_percentage: float
    timestamp: datetime
    sample_entries: list[dict]
    error: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "current_count": self.current_count,
            "max_count": self.max_count,
            "usage_percentage": round(self.usage_percentage, 2),
            "timestamp": self.timestamp.isoformat(),
            "sample_entries": self.sample_entries,
            "error": self.error
        }


class MetricsReader:
    """
    Reads connection tracking table metrics from Linux /proc filesystem.
    
    Data Sources:
    - /proc/sys/net/netfilter/nf_conntrack_max (maximum entries)
    - /proc/sys/net/netfilter/nf_conntrack_count (current entries)
    - /proc/net/nf_conntrack (optional sampling)
    """
    
    # Proc file paths
    CONNTRACK_MAX_PATH = "/proc/sys/net/netfilter/nf_conntrack_max"
    CONNTRACK_COUNT_PATH = "/proc/sys/net/netfilter/nf_conntrack_count"
    CONNTRACK_TABLE_PATH = "/proc/net/nf_conntrack"
    
    # For demo/testing when /proc files are not available
    DEMO_MODE = False
    
    def __init__(self, demo_mode: bool = False):
        """
        Initialize the metrics reader.
        
        Args:
            demo_mode: If True, generate simulated data for testing
        """
        self.demo_mode = demo_mode or not self._check_proc_available()
        if self.demo_mode:
            self._demo_base_count = random.randint(1000, 5000)
            self._demo_max = 65536
    
    def _check_proc_available(self) -> bool:
        """Check if /proc files are available."""
        return (os.path.exists(self.CONNTRACK_MAX_PATH) and 
                os.path.exists(self.CONNTRACK_COUNT_PATH))
    
    def _read_proc_file(self, path: str) -> Optional[int]:
        """Read an integer value from a proc file."""
        try:
            with open(path, 'r') as f:
                return int(f.read().strip())
        except (FileNotFoundError, PermissionError, ValueError) as e:
            return None
    
    def _parse_conntrack_entry(self, line: str) -> Optional[dict]:
        """Parse a single conntrack table entry."""
        try:
            # Basic parsing of nf_conntrack format
            # Format varies, but typically includes protocol, timeouts, addresses
            parts = line.strip().split()
            if len(parts) < 5:
                return None
            
            entry = {
                "protocol": parts[0] if parts else "unknown",
                "raw": line.strip()[:100]  # Truncated raw entry
            }
            
            # Extract source and destination if present
            src_match = re.search(r'src=(\S+)', line)
            dst_match = re.search(r'dst=(\S+)', line)
            
            if src_match:
                entry["src"] = src_match.group(1)
            if dst_match:
                entry["dst"] = dst_match.group(1)
            
            return entry
        except Exception:
            return None
    
    def _sample_conntrack_table(self, sample_size: int = 10) -> list[dict]:
        """Sample entries from the connection tracking table."""
        entries = []
        
        if self.demo_mode:
            # Generate demo entries
            protocols = ["tcp", "udp", "icmp"]
            for _ in range(sample_size):
                entry = {
                    "protocol": random.choice(protocols),
                    "src": f"192.168.1.{random.randint(1, 254)}",
                    "dst": f"10.0.0.{random.randint(1, 254)}",
                    "state": "ESTABLISHED" if random.random() > 0.3 else "TIME_WAIT"
                }
                entries.append(entry)
            return entries
        
        try:
            with open(self.CONNTRACK_TABLE_PATH, 'r') as f:
                lines = f.readlines()[:sample_size]
                for line in lines:
                    entry = self._parse_conntrack_entry(line)
                    if entry:
                        entries.append(entry)
        except (FileNotFoundError, PermissionError):
            pass
        
        return entries
    
    def _generate_demo_metrics(self) -> ConnTrackMetrics:
        """Generate simulated metrics for demo purposes."""
        # Simulate some variation
        variation = random.randint(-200, 500)
        current = max(0, self._demo_base_count + variation)
        
        # Occasionally spike towards threshold
        if random.random() < 0.05:  # 5% chance of spike
            spike_percentage = random.choice([0.72, 0.86, 0.96])
            current = int(self._demo_max * spike_percentage)
        
        usage_percentage = (current / self._demo_max) * 100
        
        return ConnTrackMetrics(
            current_count=current,
            max_count=self._demo_max,
            usage_percentage=usage_percentage,
            timestamp=datetime.now(),
            sample_entries=self._sample_conntrack_table()
        )
    
    def read_metrics(self) -> ConnTrackMetrics:
        """
        Read current connection tracking metrics.
        
        Returns:
            ConnTrackMetrics object with current state
        """
        if self.demo_mode:
            return self._generate_demo_metrics()
        
        max_count = self._read_proc_file(self.CONNTRACK_MAX_PATH)
        current_count = self._read_proc_file(self.CONNTRACK_COUNT_PATH)
        
        if max_count is None or current_count is None:
            return ConnTrackMetrics(
                current_count=0,
                max_count=0,
                usage_percentage=0.0,
                timestamp=datetime.now(),
                sample_entries=[],
                error="Unable to read /proc files. Check permissions."
            )
        
        usage_percentage = (current_count / max_count) * 100 if max_count > 0 else 0.0
        
        return ConnTrackMetrics(
            current_count=current_count,
            max_count=max_count,
            usage_percentage=usage_percentage,
            timestamp=datetime.now(),
            sample_entries=self._sample_conntrack_table()
        )
    
    def get_status(self) -> dict:
        """Get a quick status summary."""
        metrics = self.read_metrics()
        return {
            "status": "ok" if metrics.error is None else "error",
            "current": metrics.current_count,
            "max": metrics.max_count,
            "percentage": round(metrics.usage_percentage, 2),
            "timestamp": metrics.timestamp.isoformat(),
            "demo_mode": self.demo_mode
        }
