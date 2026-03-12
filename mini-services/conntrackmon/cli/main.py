"""
CLI Tool for CRYPTSK ConnTrack Monitor
Command-line interface for monitoring connection tracking table.
"""

import sys
import os
import argparse
import time
import json
import asyncio
from datetime import datetime

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core import MetricsReader, ThresholdEngine, AlertLevel, Reporter


class ConnTrackMonitorCLI:
    """CLI interface for ConnTrack Monitor."""
    
    def __init__(self, demo_mode: bool = False):
        self.metrics_reader = MetricsReader(demo_mode=demo_mode)
        self.threshold_engine = ThresholdEngine()
        self.reporter = Reporter()
    
    def status(self):
        """Show current status."""
        metrics = self.metrics_reader.read_metrics()
        alert = self.threshold_engine.check(metrics.usage_percentage)
        alerts = self.threshold_engine.get_recent_alerts()
        
        print(self.reporter.format_status(metrics, alerts))
        
        if alert:
            print("\n" + self.reporter.format_alert(alert))
        
        return 0 if metrics.error is None else 1
    
    def monitor(self, interval: float = 1.0, count: int = 0):
        """
        Continuous monitoring mode.
        
        Args:
            interval: Update interval in seconds
            count: Number of updates (0 = infinite)
        """
        print("\n  CRYPTSK ConnTrack Monitor - Live Monitoring")
        print("  Press Ctrl+C to stop\n")
        
        iteration = 0
        try:
            while count == 0 or iteration < count:
                metrics = self.metrics_reader.read_metrics()
                alert = self.threshold_engine.check(metrics.usage_percentage)
                
                # Clear line and print status
                line = self.reporter.format_monitor_line(metrics)
                print(f"\r{line}", end="", flush=True)
                
                # Print alert if any (on new line)
                if alert:
                    print(f"\n{self.reporter.format_alert(alert)}")
                
                time.sleep(interval)
                iteration += 1
                
        except KeyboardInterrupt:
            print("\n\n  Monitoring stopped.")
        
        return 0
    
    def export(self, format: str = "json", output: str = None):
        """
        Export data.
        
        Args:
            format: Export format (json/csv)
            output: Output file path (optional)
        """
        metrics = self.metrics_reader.read_metrics()
        self.threshold_engine.check(metrics.usage_percentage)
        alerts = self.threshold_engine.get_all_alerts()
        
        if format == "json":
            data = self.reporter.to_json(metrics, alerts)
        elif format == "csv":
            data = self.reporter.to_csv(metrics, alerts)
        else:
            print(f"Error: Unknown format '{format}'", file=sys.stderr)
            return 1
        
        if output:
            with open(output, 'w') as f:
                f.write(data)
            print(f"Exported to {output}")
        else:
            print(data)
        
        return 0


def main():
    """Main CLI entry point."""
    parser = argparse.ArgumentParser(
        prog="conntrackmon",
        description="CRYPTSK ConnTrack Monitor - Monitor Linux connection tracking table",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  conntrackmon status              Show current status
  conntrackmon monitor             Continuous monitoring
  conntrackmon monitor -i 2        Monitor with 2-second interval
  conntrackmon export --json       Export as JSON
  conntrackmon export --csv -o data.csv   Export to CSV file
        """
    )
    
    parser.add_argument(
        "--demo", 
        action="store_true",
        help="Run in demo mode with simulated data"
    )
    
    subparsers = parser.add_subparsers(dest="command", help="Available commands")
    
    # Status command
    status_parser = subparsers.add_parser("status", help="Show current status")
    
    # Monitor command
    monitor_parser = subparsers.add_parser("monitor", help="Continuous monitoring")
    monitor_parser.add_argument(
        "-i", "--interval",
        type=float,
        default=1.0,
        help="Update interval in seconds (default: 1.0)"
    )
    monitor_parser.add_argument(
        "-c", "--count",
        type=int,
        default=0,
        help="Number of updates (default: infinite)"
    )
    
    # Export command
    export_parser = subparsers.add_parser("export", help="Export data")
    export_parser.add_argument(
        "--json",
        action="store_true",
        help="Export as JSON"
    )
    export_parser.add_argument(
        "--csv",
        action="store_true",
        help="Export as CSV"
    )
    export_parser.add_argument(
        "-o", "--output",
        type=str,
        help="Output file path"
    )
    
    args = parser.parse_args()
    
    # Create CLI instance
    cli = ConnTrackMonitorCLI(demo_mode=args.demo)
    
    # Execute command
    if args.command == "status":
        return cli.status()
    elif args.command == "monitor":
        return cli.monitor(interval=args.interval, count=args.count)
    elif args.command == "export":
        format_type = "json" if args.json else "csv" if args.csv else "json"
        return cli.export(format=format_type, output=args.output)
    else:
        parser.print_help()
        return 0


if __name__ == "__main__":
    sys.exit(main())
