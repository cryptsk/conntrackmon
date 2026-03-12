# CRYPTSK ConnTrack Monitor

<div align="center">
  <img src="public/logo.png" alt="CRYPTSK Logo" width="200" />
  
  **Connection Tracking Table Monitor for Linux**
  
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
  [![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
  [![Next.js 16](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org/)
</div>

---

## Overview

**CRYPTSK ConnTrack Monitor** is a production-ready open-source tool for monitoring Linux connection tracking table usage and warning before exhaustion. It features both a command-line interface (CLI) and a real-time web dashboard.

### Why ConnTrack Monitor?

Connection tracking is essential for Linux firewalls, NAT, and network security. When the connection tracking table fills up, new connections are dropped, causing service disruptions. This tool helps administrators:

- Monitor table usage in real-time
- Get alerts before exhaustion occurs
- Export data for analysis and capacity planning
- Prevent service outages due to connection tracking limits

---

## Features

- ✅ **Real-time Monitoring** - Track connection tracking table usage live
- ✅ **Threshold Alerts** - Configurable warning levels (70%, 85%, 95%)
- ✅ **Multiple Interfaces** - CLI tool and Web dashboard
- ✅ **Data Export** - JSON and CSV export capabilities
- ✅ **Read-only** - No system modifications, safe for production
- ✅ **Demo Mode** - Works without `/proc` access for testing
- ✅ **Open Source** - MIT licensed, free to use and modify

---

## Architecture

```
conntrackmon/
├── core/
│   ├── __init__.py
│   ├── metrics_reader.py    # Read from /proc filesystem
│   ├── threshold_engine.py  # Alert generation logic
│   └── reporter.py          # Output formatting
├── cli/
│   └── main.py              # CLI implementation
├── api/
│   └── main.py              # FastAPI backend
├── README.md
├── requirements.txt
└── LICENSE
```

---

## Data Sources

The tool reads from the following Linux proc files:

| File | Purpose |
|------|---------|
| `/proc/sys/net/netfilter/nf_conntrack_max` | Maximum entries |
| `/proc/sys/net/netfilter/nf_conntrack_count` | Current entries |
| `/proc/net/nf_conntrack` | Optional sampling of connections |

---

## Installation

### Requirements

- **Python 3.11+**
- **Linux** (for actual connection tracking data)
- **Root access** (to read `/proc/net/nf_conntrack`)
- **Node.js 18+** (for web dashboard, optional)

### Quick Start

```bash
# Clone the repository
git clone https://github.com/cryptsk/conntrackmon.git
cd conntrackmon

# Install Python dependencies
cd mini-services/conntrackmon
pip install -r requirements.txt

# Run CLI
python -c "import sys; sys.path.insert(0, '.'); from cli.main import main; sys.argv=['conntrackmon', 'status']; main()"
```

---

## Usage

### CLI Commands

#### Show Current Status

```bash
conntrackmon status
```

**Output:**
```
══════════════════════════════════════════════════
  CRYPTSK ConnTrack Monitor - Status Report
══════════════════════════════════════════════════

  Timestamp: 2024-01-15 10:30:45

  Connection Tracking Table:
    Current Entries:  15,234
    Maximum Capacity: 65,536
    Usage:            23.25%

  Status: 🟢 OK - Normal Usage
══════════════════════════════════════════════════
```

#### Continuous Monitoring

```bash
# Default: 1 second interval
conntrackmon monitor

# Custom interval
conntrackmon monitor -i 2

# Limited iterations
conntrackmon monitor -c 100
```

#### Export Data

```bash
# JSON export
conntrackmon export --json

# CSV export
conntrackmon export --csv

# Save to file
conntrackmon export --json -o report.json
```

#### Demo Mode

For testing without actual `/proc` access:

```bash
conntrackmon --demo status
conntrackmon --demo monitor
```

---

### Web Dashboard

#### Start the API Server

```bash
cd mini-services/conntrackmon
python -m uvicorn api.main:app --host 127.0.0.1 --port 3030
```

#### Features

- 📊 **Real-time Usage Gauge** with color-coded status
- 📈 **Historical Graph** showing usage trends
- 🚨 **Alert History** with severity indicators
- 📋 **Sample Connections** display
- 📥 **Export** functionality (JSON/CSV)

---

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | API information |
| `/api/status` | GET | Quick status summary |
| `/api/metrics` | GET | Detailed metrics |
| `/api/alerts` | GET | Recent alerts |
| `/api/history` | GET | Metrics history for graphs |
| `/api/thresholds` | GET | Threshold configuration |
| `/api/export` | GET | Full JSON export |
| `/api/export/csv` | GET | CSV export |

---

## Thresholds

Default alert thresholds:

| Level | Threshold | Description | Color |
|-------|-----------|-------------|-------|
| Warning | 70% | Elevated usage | 🟠 Orange |
| Critical | 85% | High usage | 🔴 Red |
| Emergency | 95% | Near exhaustion | 🔴 Dark Red |

---

## Example Outputs

### JSON Export

```json
{
  "report": {
    "generated_at": "2024-01-15T10:30:45.123456",
    "tool": "CRYPTSK ConnTrack Monitor",
    "version": "1.0.0"
  },
  "metrics": {
    "current_count": 15234,
    "max_count": 65536,
    "usage_percentage": 23.25,
    "timestamp": "2024-01-15T10:30:45.123456",
    "sample_entries": [...]
  },
  "alerts": [...],
  "thresholds": {
    "warning": 70.0,
    "critical": 85.0,
    "emergency": 95.0
  }
}
```

### CSV Export

```csv
Connection Tracking Metrics
timestamp,current_count,max_count,usage_percentage
2024-01-15T10:30:45,15234,65536,23.25

Alert History
timestamp,level,threshold,current_percentage,message
2024-01-15T10:30:45,warning,70.0,72.50,"Connection tracking table usage at 72.5%..."
```

---

## Security

- 🔒 **Read-only** - No modifications to system settings
- 🔒 **No sysctl changes** - Does not modify kernel parameters
- 🔒 **No auto-scaling** - No automatic capacity adjustments
- 🔒 **Localhost only** - Web API bound to localhost by default

---

## Troubleshooting

### Permission Denied

If you get permission errors reading `/proc/net/nf_conntrack`:
- Run with elevated privileges: `sudo conntrackmon status`
- Or use demo mode: `conntrackmon --demo status`

### No Data Available

If the tool reports no data:
- Ensure `nf_conntrack` kernel module is loaded
- Check if connection tracking is enabled on your system
- Use demo mode for testing

---

## Contributing

We welcome contributions! Please see our contributing guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## Support

- **Issues:** [GitHub Issues](https://github.com/cryptsk/conntrackmon/issues)
- **Email:** info@cryptsk.com
- **Website:** https://cryptsk.com

---

## Author

**CRYPTSK Pvt Ltd**

*Made with care for the Linux security community.*

---

<div align="center">
  <a href="https://cryptsk.com">
    <img src="public/logo.png" alt="CRYPTSK" width="100" />
  </a>
  
  **[Website](https://cryptsk.com)** • 
  **[Contact](mailto:info@cryptsk.com)** • 
  **[GitHub](https://github.com/cryptsk)**
</div>
