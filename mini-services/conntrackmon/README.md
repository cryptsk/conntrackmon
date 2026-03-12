# CRYPTSK ConnTrack Monitor - Backend

**Python Backend for Connection Tracking Table Monitor**

Part of the CRYPTSK ConnTrack Monitor project.

## Overview

This is the Python backend that provides:
- CLI tool for monitoring connection tracking table
- FastAPI REST API for the web dashboard
- Core modules for metrics reading and alert generation

## Installation

```bash
pip install -r requirements.txt
```

## Usage

### CLI Tool

```bash
# Show status
python -c "import sys; sys.path.insert(0, '.'); from cli.main import main; sys.argv=['conntrackmon', 'status']; main()"

# Continuous monitoring
python -c "import sys; sys.path.insert(0, '.'); from cli.main import main; sys.argv=['conntrackmon', 'monitor']; main()"

# Export data
python -c "import sys; sys.path.insert(0, '.'); from cli.main import main; sys.argv=['conntrackmon', 'export', '--json']; main()"
```

### API Server

```bash
python -m uvicorn api.main:app --host 127.0.0.1 --port 3030
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | API information |
| `/api/status` | GET | Quick status summary |
| `/api/metrics` | GET | Detailed metrics |
| `/api/alerts` | GET | Recent alerts |
| `/api/history` | GET | Metrics history |
| `/api/thresholds` | GET | Threshold config |
| `/api/export` | GET | JSON export |
| `/api/export/csv` | GET | CSV export |

## Architecture

```
core/
├── metrics_reader.py  - Read from /proc filesystem
├── threshold_engine.py - Alert generation
└── reporter.py        - Output formatting

cli/
└── main.py            - CLI implementation

api/
└── main.py            - FastAPI backend
```

## License

MIT License - CRYPTSK Pvt Ltd

## Support

- Website: https://cryptsk.com
- Email: info@cryptsk.com
- Issues: GitHub Issues

---

Made with care for the Linux security community.
