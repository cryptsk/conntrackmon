"""
FastAPI Backend for CRYPTSK ConnTrack Monitor
Provides REST API and WebSocket for real-time monitoring.
"""

import sys
import os

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional
import asyncio
import json
from datetime import datetime

from core import MetricsReader, ThresholdEngine, AlertLevel, Reporter

# Initialize FastAPI app
app = FastAPI(
    title="CRYPTSK ConnTrack Monitor",
    description="Connection Tracking Table Monitor API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS for localhost only (security requirement)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize components
metrics_reader = MetricsReader(demo_mode=True)  # Demo mode for testing
threshold_engine = ThresholdEngine()
reporter = Reporter()

# Store for metrics history
metrics_history: list[dict] = []
MAX_HISTORY = 300  # Keep 5 minutes of history at 1s intervals


class StatusResponse(BaseModel):
    status: str
    current: int
    max: int
    percentage: float
    timestamp: str
    demo_mode: bool


class MetricsResponse(BaseModel):
    current_count: int
    max_count: int
    usage_percentage: float
    timestamp: str
    sample_entries: list
    error: Optional[str] = None


class AlertResponse(BaseModel):
    level: str
    threshold: float
    current_percentage: float
    message: str
    timestamp: str


class ExportResponse(BaseModel):
    report: dict
    metrics: dict
    alerts: list
    thresholds: dict


@app.get("/", response_class=JSONResponse)
async def root():
    """Root endpoint with API information."""
    return {
        "name": "CRYPTSK ConnTrack Monitor API",
        "version": "1.0.0",
        "endpoints": {
            "status": "/api/status",
            "metrics": "/api/metrics",
            "alerts": "/api/alerts",
            "export": "/api/export",
            "history": "/api/history",
            "thresholds": "/api/thresholds"
        }
    }


@app.get("/api/status", response_model=StatusResponse)
async def get_status():
    """Get quick status summary."""
    status = metrics_reader.get_status()
    metrics = metrics_reader.read_metrics()
    
    # Check thresholds
    threshold_engine.check(metrics.usage_percentage)
    
    return StatusResponse(**status)


@app.get("/api/metrics", response_model=MetricsResponse)
async def get_metrics():
    """Get detailed metrics."""
    metrics = metrics_reader.read_metrics()
    
    # Check thresholds and update history
    threshold_engine.check(metrics.usage_percentage)
    
    # Update history
    metrics_history.append(metrics.to_dict())
    if len(metrics_history) > MAX_HISTORY:
        metrics_history.pop(0)
    
    return MetricsResponse(**metrics.to_dict())


@app.get("/api/alerts")
async def get_alerts(count: int = 20):
    """Get recent alerts."""
    alerts = threshold_engine.get_recent_alerts(count)
    return [AlertResponse(**alert.to_dict()) for alert in alerts]


@app.get("/api/history")
async def get_history(count: int = 60):
    """Get metrics history for graphing."""
    return metrics_history[-count:]


@app.get("/api/thresholds")
async def get_thresholds():
    """Get current threshold configuration."""
    return threshold_engine.get_threshold_config()


@app.get("/api/export")
async def export_data():
    """Export all data as JSON."""
    metrics = metrics_reader.read_metrics()
    alerts = threshold_engine.get_all_alerts()
    return json.loads(reporter.to_json(metrics, alerts))


@app.get("/api/export/csv")
async def export_csv():
    """Export data as CSV."""
    metrics = metrics_reader.read_metrics()
    alerts = threshold_engine.get_all_alerts()
    from fastapi.responses import PlainTextResponse
    return PlainTextResponse(
        content=reporter.to_csv(metrics, alerts),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=conntrack_export.csv"}
    )


# WebSocket removed for simplicity - using polling instead


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=3030)
