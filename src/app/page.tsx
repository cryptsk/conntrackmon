'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ScrollArea } from '@/components/ui/scroll-area'
import { 
  Activity, 
  AlertTriangle, 
  AlertCircle, 
  AlertOctagon, 
  Download, 
  RefreshCw,
  Server,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Mail,
  Globe,
  Shield
} from 'lucide-react'

interface Metrics {
  current_count: number
  max_count: number
  usage_percentage: number
  timestamp: string
  sample_entries: Array<{
    protocol: string
    src?: string
    dst?: string
    state?: string
  }>
  error?: string
}

interface AlertItem {
  level: 'info' | 'warning' | 'critical' | 'emergency'
  threshold: number
  current_percentage: number
  message: string
  timestamp: string
}

interface HistoryPoint {
  current_count: number
  max_count: number
  usage_percentage: number
  timestamp: string
}

const API_PORT = 3030

async function fetchAPI<T>(endpoint: string): Promise<T> {
  const separator = endpoint.includes('?') ? '&' : '?'
  const url = `/api${endpoint}${separator}XTransformPort=${API_PORT}`
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

export default function ConnTrackMonitorDashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [history, setHistory] = useState<HistoryPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [autoRefresh, setAutoRefresh] = useState(true)

  const fetchData = useCallback(async () => {
    try {
      setError(null)
      const [metricsData, alertsData, historyData] = await Promise.all([
        fetchAPI<Metrics>('/metrics'),
        fetchAPI<AlertItem[]>('/alerts?count=20'),
        fetchAPI<HistoryPoint[]>('/history?count=60')
      ])
      setMetrics(metricsData)
      setAlerts(alertsData)
      setHistory(historyData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!autoRefresh) return
    const interval = setInterval(fetchData, 1000)
    return () => clearInterval(interval)
  }, [autoRefresh, fetchData])

  const exportData = async (format: 'json' | 'csv') => {
    try {
      if (format === 'json') {
        const data = await fetchAPI('/export')
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `conntrack_export_${new Date().toISOString().slice(0, 10)}.json`
        a.click()
        URL.revokeObjectURL(url)
      } else {
        const res = await fetch(`/api/export/csv?XTransformPort=${API_PORT}`)
        if (!res.ok) throw new Error(`Export failed: ${res.status}`)
        const text = await res.text()
        const blob = new Blob([text], { type: 'text/csv' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `conntrack_export_${new Date().toISOString().slice(0, 10)}.csv`
        a.click()
        URL.revokeObjectURL(url)
      }
    } catch (err) {
      console.error('Export failed:', err)
    }
  }

  const getStatusColor = (percentage: number) => {
    if (percentage >= 95) return 'text-red-600'
    if (percentage >= 85) return 'text-red-500'
    if (percentage >= 70) return 'text-orange-500'
    return 'text-green-600'
  }

  const getStatusBg = (percentage: number) => {
    if (percentage >= 95) return 'bg-red-100 border-red-300'
    if (percentage >= 85) return 'bg-red-50 border-red-200'
    if (percentage >= 70) return 'bg-orange-50 border-orange-200'
    return 'bg-white border-gray-200'
  }

  const getStatusBadge = (percentage: number) => {
    if (percentage >= 95) return { variant: 'destructive' as const, label: 'EMERGENCY', class: 'bg-red-600' }
    if (percentage >= 85) return { variant: 'destructive' as const, label: 'CRITICAL', class: 'bg-red-500' }
    if (percentage >= 70) return { variant: 'secondary' as const, label: 'WARNING', class: 'bg-orange-500' }
    return { variant: 'default' as const, label: 'OK', class: 'bg-green-600' }
  }

  const getAlertIcon = (level: string) => {
    switch (level) {
      case 'emergency': return <AlertOctagon className="h-4 w-4 text-red-600" />
      case 'critical': return <AlertCircle className="h-4 w-4 text-red-500" />
      case 'warning': return <AlertTriangle className="h-4 w-4 text-orange-500" />
      default: return <CheckCircle2 className="h-4 w-4 text-green-600" />
    }
  }

  // Calculate graph dimensions
  const graphWidth = 600
  const graphHeight = 200
  const padding = 40

  // Generate path for the graph
  const generateGraphPath = () => {
    if (history.length < 2) return ''
    
    const maxVal = Math.max(...history.map(h => h.usage_percentage), 100)
    const points = history.map((point, i) => {
      const x = padding + (i / (history.length - 1)) * (graphWidth - 2 * padding)
      const y = graphHeight - padding - (point.usage_percentage / maxVal) * (graphHeight - 2 * padding)
      return `${x},${y}`
    })
    
    return `M ${points.join(' L ')}`
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <img src="/logo.png" alt="CRYPTSK" className="h-16 mx-auto mb-4" />
          <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-3 text-red-600" />
          <p className="text-gray-600">Initializing ConnTrack Monitor...</p>
        </div>
      </div>
    )
  }

  const statusBadge = metrics ? getStatusBadge(metrics.usage_percentage) : { variant: 'default' as const, label: 'UNKNOWN', class: 'bg-gray-500' }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Header */}
      <header className="border-b-2 border-red-600 bg-white shadow-sm">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="CRYPTSK" className="h-10" />
              <div className="border-l-2 border-red-600 pl-3">
                <h1 className="text-lg font-bold text-gray-900">ConnTrack Monitor</h1>
                <p className="text-xs text-gray-500">Connection Tracking Table Monitor</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-white text-sm font-medium ${statusBadge.class}`}>
                {statusBadge.label}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAutoRefresh(!autoRefresh)}
                className="border-red-600 text-red-600 hover:bg-red-50"
              >
                {autoRefresh ? 'Pause' : 'Resume'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchData}
                className="border-red-600 text-red-600 hover:bg-red-50"
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                Refresh
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-6">
        {error && (
          <Alert variant="destructive" className="mb-6 border-red-600 bg-red-50">
            <XCircle className="h-4 w-4" />
            <AlertTitle>Connection Error</AlertTitle>
            <AlertDescription>
              {error}. Backend API may not be running. 
              <Button 
                variant="link" 
                className="text-red-600 p-0 ml-2"
                onClick={fetchData}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Metrics */}
          <div className="space-y-6">
            {/* Current Usage Card */}
            <Card className={`border-2 ${metrics ? getStatusBg(metrics.usage_percentage) : 'border-gray-200'}`}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-700">
                  <Activity className="h-4 w-4 text-red-600" />
                  Current Usage
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <>
                    <div className="text-5xl font-bold mb-3">
                      <span className={getStatusColor(metrics.usage_percentage)}>
                        {metrics.usage_percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-4 bg-gray-200 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          metrics.usage_percentage >= 95 ? 'bg-red-600' :
                          metrics.usage_percentage >= 85 ? 'bg-red-500' :
                          metrics.usage_percentage >= 70 ? 'bg-orange-500' :
                          'bg-green-500'
                        }`}
                        style={{ width: `${Math.min(metrics.usage_percentage, 100)}%` }}
                      />
                    </div>
                    <div className="mt-5 grid grid-cols-2 gap-4 text-sm">
                      <div className="p-3 bg-gray-50 rounded-lg">
                        <p className="text-gray-500 text-xs uppercase">Current Entries</p>
                        <p className="text-2xl font-bold text-gray-900">{metrics.current_count.toLocaleString()}</p>
                      </div>
                      <div className="p-3 bg-gray-50 rounded-lg">
                        <p className="text-gray-500 text-xs uppercase">Maximum Capacity</p>
                        <p className="text-2xl font-bold text-gray-900">{metrics.max_count.toLocaleString()}</p>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Thresholds Card */}
            <Card className="border-2 border-gray-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-700">
                  <TrendingUp className="h-4 w-4 text-red-600" />
                  Threshold Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { level: 70, label: 'Warning', color: 'bg-orange-500', borderColor: 'border-orange-500' },
                    { level: 85, label: 'Critical', color: 'bg-red-500', borderColor: 'border-red-500' },
                    { level: 95, label: 'Emergency', color: 'bg-red-600', borderColor: 'border-red-600' }
                  ].map(threshold => {
                    const isActive = metrics && metrics.usage_percentage >= threshold.level
                    return (
                      <div 
                        key={threshold.level} 
                        className={`flex items-center justify-between p-3 rounded-lg border-2 transition-all ${
                          isActive ? `${threshold.borderColor} bg-red-50` : 'border-gray-200 bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-4 h-4 rounded-full ${threshold.color} ${isActive ? 'animate-pulse' : 'opacity-30'}`} />
                          <span className={`font-medium ${isActive ? 'text-red-700' : 'text-gray-600'}`}>{threshold.label}</span>
                        </div>
                        <span className={`font-bold ${isActive ? 'text-red-600' : 'text-gray-500'}`}>
                          {threshold.level}%
                        </span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Info Card */}
            <Card className="border-2 border-gray-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2 text-gray-700">
                  <Clock className="h-4 w-4 text-red-600" />
                  System Info
                </CardTitle>
              </CardHeader>
              <CardContent>
                {metrics && (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Last Updated</span>
                      <span className="font-medium text-gray-900">
                        {new Date(metrics.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Mode</span>
                      <span className="font-medium text-red-600">Demo</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Version</span>
                      <span className="font-medium text-gray-900">1.0.0</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">License</span>
                      <span className="font-medium text-gray-900">MIT</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Center Column - Graph */}
          <div className="lg:col-span-2 space-y-6">
            {/* Usage Graph */}
            <Card className="border-2 border-gray-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-gray-900">
                  <TrendingUp className="h-5 w-5 text-red-600" />
                  Real-time Usage Graph
                </CardTitle>
                <CardDescription className="text-gray-500">
                  Connection tracking usage over time (last {history.length} seconds)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="w-full overflow-x-auto bg-gray-50 rounded-lg p-2">
                  <svg 
                    viewBox={`0 0 ${graphWidth} ${graphHeight}`} 
                    className="w-full h-auto min-w-[400px]"
                    style={{ minHeight: '200px' }}
                  >
                    {/* Background */}
                    <rect 
                      x={padding} 
                      y={padding} 
                      width={graphWidth - 2 * padding} 
                      height={graphHeight - 2 * padding} 
                      fill="white" 
                      stroke="#e5e7eb"
                      strokeWidth="1"
                      rx="4"
                    />
                    
                    {/* Grid lines */}
                    {[0, 25, 50, 75, 100].map(val => {
                      const y = graphHeight - padding - (val / 100) * (graphHeight - 2 * padding)
                      return (
                        <g key={val}>
                          <line 
                            x1={padding} 
                            y1={y} 
                            x2={graphWidth - padding} 
                            y2={y} 
                            stroke="#e5e7eb" 
                            strokeDasharray="4"
                          />
                          <text 
                            x={padding - 8} 
                            y={y + 4} 
                            fontSize="10" 
                            fill="#6b7280"
                            textAnchor="end"
                          >
                            {val}%
                          </text>
                        </g>
                      )
                    })}
                    
                    {/* Threshold lines */}
                    <line 
                      x1={padding} 
                      y1={graphHeight - padding - (70 / 100) * (graphHeight - 2 * padding)} 
                      x2={graphWidth - padding} 
                      y2={graphHeight - padding - (70 / 100) * (graphHeight - 2 * padding)} 
                      stroke="#f97316" 
                      strokeWidth="1.5"
                      strokeDasharray="6,3"
                    />
                    <line 
                      x1={padding} 
                      y1={graphHeight - padding - (85 / 100) * (graphHeight - 2 * padding)} 
                      x2={graphWidth - padding} 
                      y2={graphHeight - padding - (85 / 100) * (graphHeight - 2 * padding)} 
                      stroke="#ef4444" 
                      strokeWidth="1.5"
                      strokeDasharray="6,3"
                    />
                    <line 
                      x1={padding} 
                      y1={graphHeight - padding - (95 / 100) * (graphHeight - 2 * padding)} 
                      x2={graphWidth - padding} 
                      y2={graphHeight - padding - (95 / 100) * (graphHeight - 2 * padding)} 
                      stroke="#dc2626" 
                      strokeWidth="2"
                      strokeDasharray="6,3"
                    />
                    
                    {/* Usage line */}
                    {history.length > 1 && (
                      <>
                        <path 
                          d={generateGraphPath()} 
                          fill="none" 
                          stroke="#dc2626" 
                          strokeWidth="2.5"
                        />
                        <circle 
                          cx={graphWidth - padding}
                          cy={graphHeight - padding - (history[history.length - 1]?.usage_percentage || 0) / 100 * (graphHeight - 2 * padding)}
                          r="5"
                          fill="#dc2626"
                          stroke="white"
                          strokeWidth="2"
                        />
                      </>
                    )}
                    
                    {/* Labels */}
                    <text x={padding} y={graphHeight - 10} fontSize="10" fill="#6b7280">
                      {history.length > 0 ? new Date(history[0]?.timestamp).toLocaleTimeString() : '-'}
                    </text>
                    <text x={graphWidth - padding} y={graphHeight - 10} fontSize="10" fill="#6b7280" textAnchor="end">
                      Now
                    </text>
                  </svg>
                </div>
              </CardContent>
            </Card>

            {/* Tabs for Alerts and Connections */}
            <Tabs defaultValue="alerts">
              <TabsList className="bg-gray-100">
                <TabsTrigger value="alerts" className="data-[state=active]:bg-white data-[state=active]:text-red-600">Alert History</TabsTrigger>
                <TabsTrigger value="connections" className="data-[state=active]:bg-white data-[state=active]:text-red-600">Sample Connections</TabsTrigger>
                <TabsTrigger value="export" className="data-[state=active]:bg-white data-[state=active]:text-red-600">Export</TabsTrigger>
                <TabsTrigger value="about" className="data-[state=active]:bg-white data-[state=active]:text-red-600">About</TabsTrigger>
              </TabsList>
              
              <TabsContent value="alerts">
                <Card className="border-2 border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-sm text-gray-700">Recent Alerts</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {alerts.length === 0 ? (
                      <div className="text-center py-8">
                        <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-2" />
                        <p className="text-gray-500">No alerts - system is healthy</p>
                      </div>
                    ) : (
                      <ScrollArea className="h-64">
                        <div className="space-y-2">
                          {alerts.map((alert, i) => (
                            <div 
                              key={i}
                              className="flex items-start gap-3 p-3 rounded-lg bg-red-50 border border-red-200"
                            >
                              {getAlertIcon(alert.level)}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium capitalize text-red-700">{alert.level}</p>
                                <p className="text-xs text-gray-600 truncate">
                                  {alert.message}
                                </p>
                                <p className="text-xs text-gray-400 mt-1">
                                  {new Date(alert.timestamp).toLocaleString()}
                                </p>
                              </div>
                              <span className="px-2 py-1 rounded bg-red-100 text-red-700 text-xs font-bold">
                                {alert.current_percentage.toFixed(1)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="connections">
                <Card className="border-2 border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-sm text-gray-700">Sample Connection Entries</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {metrics?.sample_entries && metrics.sample_entries.length > 0 ? (
                      <ScrollArea className="h-64">
                        <div className="space-y-2">
                          {metrics.sample_entries.map((entry, i) => (
                            <div 
                              key={i}
                              className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 border border-gray-200"
                            >
                              <span className="px-2 py-1 rounded bg-red-100 text-red-700 text-xs font-bold uppercase">
                                {entry.protocol}
                              </span>
                              <div className="flex-1 text-sm text-gray-600">
                                {entry.src && entry.dst && (
                                  <span>
                                    {entry.src} → {entry.dst}
                                  </span>
                                )}
                              </div>
                              {entry.state && (
                                <span className="px-2 py-1 rounded bg-gray-200 text-gray-700 text-xs">
                                  {entry.state}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    ) : (
                      <p className="text-sm text-gray-500 text-center py-4">
                        No connection entries available
                      </p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
              
              <TabsContent value="export">
                <Card className="border-2 border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-sm text-gray-700">Export Data</CardTitle>
                    <CardDescription className="text-gray-500">
                      Download connection tracking data for analysis
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-col sm:flex-row gap-4">
                      <Button 
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                        onClick={() => exportData('json')}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Export JSON
                      </Button>
                      <Button 
                        variant="outline"
                        className="flex-1 border-red-600 text-red-600 hover:bg-red-50"
                        onClick={() => exportData('csv')}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Export CSV
                      </Button>
                    </div>
                    <p className="text-xs text-gray-500 mt-4">
                      Exports include current metrics, alert history, and threshold configuration.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="about">
                <Card className="border-2 border-gray-200">
                  <CardHeader>
                    <CardTitle className="text-sm text-gray-700 flex items-center gap-2">
                      <Shield className="h-4 w-4 text-red-600" />
                      About CRYPTSK ConnTrack Monitor
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-4">
                      <img src="/logo.png" alt="CRYPTSK" className="h-12" />
                      <div>
                        <p className="font-bold text-gray-900">CRYPTSK ConnTrack Monitor</p>
                        <p className="text-sm text-gray-500">Version 1.0.0 | MIT License</p>
                      </div>
                    </div>
                    
                    <div className="text-sm text-gray-600 space-y-2">
                      <p>
                        A production-ready open-source tool for monitoring Linux connection tracking 
                        table usage and warning before exhaustion.
                      </p>
                      <p>
                        <strong>Features:</strong>
                      </p>
                      <ul className="list-disc list-inside text-gray-500 space-y-1">
                        <li>Real-time monitoring of connection tracking table</li>
                        <li>Configurable threshold alerts (70%, 85%, 95%)</li>
                        <li>CLI and Web Dashboard interfaces</li>
                        <li>JSON and CSV export capabilities</li>
                        <li>Read-only - No system modifications</li>
                      </ul>
                    </div>

                    <div className="border-t pt-4 space-y-2">
                      <p className="text-sm font-semibold text-gray-700">Author</p>
                      <p className="text-sm text-gray-600">CRYPTSK Pvt Ltd</p>
                    </div>

                    <div className="border-t pt-4 space-y-3">
                      <p className="text-sm font-semibold text-gray-700">Support</p>
                      <div className="space-y-2">
                        <a href="https://cryptsk.com" target="_blank" rel="noopener noreferrer" 
                           className="flex items-center gap-2 text-sm text-red-600 hover:text-red-700">
                          <Globe className="h-4 w-4" />
                          https://cryptsk.com
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <a href="mailto:info@cryptsk.com" 
                           className="flex items-center gap-2 text-sm text-red-600 hover:text-red-700">
                          <Mail className="h-4 w-4" />
                          info@cryptsk.com
                        </a>
                      </div>
                    </div>

                    <div className="border-t pt-4">
                      <p className="text-xs text-gray-400 italic">
                        Made with care for the Linux security community.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t-2 border-red-600 bg-gray-900 mt-auto">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="CRYPTSK" className="h-6 brightness-0 invert opacity-80" />
              <span className="text-gray-400 text-sm">
                © {new Date().getFullYear()} CRYPTSK Pvt Ltd. All rights reserved.
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm">
              <a href="https://cryptsk.com" target="_blank" rel="noopener noreferrer" 
                 className="text-gray-400 hover:text-red-500 flex items-center gap-1">
                <Globe className="h-4 w-4" />
                Website
              </a>
              <a href="mailto:info@cryptsk.com" 
                 className="text-gray-400 hover:text-red-500 flex items-center gap-1">
                <Mail className="h-4 w-4" />
                Contact
              </a>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-800 text-center">
            <p className="text-xs text-gray-500">
              Made with care for the Linux security community.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
