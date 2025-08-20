import { createChart, ColorType, CandlestickData, Time } from 'lightweight-charts';

interface OHLCData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

// Trading configuration
const TRADING_CONFIG = {
  has_intraday: true,
  intraday_multipliers: ["1"],
  supported_resolutions: ["1", "5", "15", "60", "240"]
};

interface MinuteData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

// Generate minute-level data from daily data
function generateMinuteData(dailyData: OHLCData[]): MinuteData[] {
  const minuteData: MinuteData[] = [];
  
  dailyData.forEach((day) => {
    const dayTimestamp = new Date(day.time).getTime() / 1000;
    const dayStart = dayTimestamp;
    
    // Generate 1440 minutes (24 hours) for each day
    for (let minute = 0; minute < 1440; minute++) {
      const minuteTimestamp = dayStart + (minute * 60);
      
      // Create realistic intraday price movement
      const progress = minute / 1440;
      const volatility = 0.002; // 0.2% volatility
      const trend = (day.close - day.open) * progress;
      
      // Add some randomness but keep it realistic
      const randomFactor = (Math.random() - 0.5) * volatility;
      const basePrice = day.open + trend;
      
      const open = minute === 0 ? day.open : minuteData[minuteData.length - 1]?.close || day.open;
      const close = basePrice + (basePrice * randomFactor);
      
      // Ensure high is highest and low is lowest
      const high = Math.max(open, close) + (Math.abs(basePrice * randomFactor * 0.5));
      const low = Math.min(open, close) - (Math.abs(basePrice * randomFactor * 0.5));
      
      minuteData.push({
        time: minuteTimestamp,
        open: Number(open.toFixed(4)),
        high: Number(high.toFixed(4)),
        low: Number(low.toFixed(4)),
        close: Number(close.toFixed(4))
      });
    }
  });
  
  return minuteData;
}

// Aggregate minute data to different timeframes
function aggregateData(minuteData: MinuteData[], resolution: string): CandlestickData[] {
  if (resolution === "1") {
    return minuteData.map(item => ({
      time: item.time as Time,
      open: item.open,
      high: item.high,
      low: item.low,
      close: item.close
    }));
  }
  
  const minutes = parseInt(resolution);
  const aggregated: CandlestickData[] = [];
  
  for (let i = 0; i < minuteData.length; i += minutes) {
    const chunk = minuteData.slice(i, i + minutes);
    if (chunk.length === 0) continue;
    
    const open = chunk[0].open;
    const close = chunk[chunk.length - 1].close;
    const high = Math.max(...chunk.map(c => c.high));
    const low = Math.min(...chunk.map(c => c.low));
    
    aggregated.push({
      time: chunk[0].time as Time,
      open,
      high,
      low,
      close
    });
  }
  
  return aggregated;
}

async function loadData(resolution: string = "1"): Promise<CandlestickData[]> {
  try {
    const response = await fetch('/usdtrub-data.json');
    const dailyData: OHLCData[] = await response.json();
    
    // Generate minute-level data
    const minuteData = generateMinuteData(dailyData);
    
    // Aggregate to requested resolution
    return aggregateData(minuteData, resolution);
  } catch (error) {
    console.error('Error loading data:', error);
    return [];
  }
}

// Create timeframe selector
function createTimeframeSelector(chart: any, candlestickSeries: any) {
  const selectorContainer = document.createElement('div');
  selectorContainer.style.cssText = `
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 1000;
    display: flex;
    gap: 5px;
  `;
  
  TRADING_CONFIG.supported_resolutions.forEach(resolution => {
    const button = document.createElement('button');
    button.textContent = resolution === "1" ? "1m" : 
                        resolution === "5" ? "5m" : 
                        resolution === "15" ? "15m" : 
                        resolution === "60" ? "1h" : "4h";
    button.style.cssText = `
      padding: 5px 10px;
      background: #2962FF;
      color: white;
      border: none;
      border-radius: 3px;
      cursor: pointer;
      font-size: 12px;
    `;
    
    button.addEventListener('click', async () => {
      // Remove active class from all buttons
      selectorContainer.querySelectorAll('button').forEach(btn => {
        btn.style.background = '#2962FF';
      });
      // Add active class to clicked button
      button.style.background = '#1976D2';
      
      // Load data for selected timeframe
      const data = await loadData(resolution);
      candlestickSeries.setData(data);
      chart.timeScale().fitContent();
    });
    
    selectorContainer.appendChild(button);
  });
  
  // Set first button as active
  const firstButton = selectorContainer.querySelector('button');
  if (firstButton) {
    (firstButton as HTMLElement).style.background = '#1976D2';
  }
  
  return selectorContainer;
}

async function initChart() {
  const chartContainer = document.getElementById('chart');
  if (!chartContainer) {
    console.error('Chart container not found');
    return;
  }
  
  // Make chart container relative for absolute positioning of selector
  chartContainer.style.position = 'relative';

  const chart = createChart(chartContainer, {
    layout: {
      background: { type: ColorType.VerticalGradient, topColor: '#181C27', bottomColor: '#131722' },
      textColor: '#B2B5BE',
    },
    width: window.innerWidth,
    height: window.innerHeight,
    grid: {
      vertLines: {
        color: 'transparent',
      },
      horzLines: {
        color: 'transparent',
      },
    },
    crosshair: {
      mode: 1,
    },
    rightPriceScale: {
      borderColor: '#cccccc',
    },
    timeScale: {
      borderColor: '#cccccc',
      timeVisible: true,
      secondsVisible: false,
    },
  });

  const candlestickSeries = chart.addCandlestickSeries({
    upColor: '#26a69a',
    downColor: '#ef5350',
    borderVisible: false,
    wickUpColor: '#26a69a',
    wickDownColor: '#ef5350',
  });

  // Create timeframe selector
  const timeframeSelector = createTimeframeSelector(chart, candlestickSeries);
  chartContainer.appendChild(timeframeSelector);
  
  // Load and set initial data (1-minute)
  const data = await loadData("1");
  if (data.length > 0) {
    candlestickSeries.setData(data);
    chart.timeScale().fitContent();
  }

  // Handle window resize
  const handleResize = () => {
    chart.applyOptions({ 
      width: window.innerWidth, 
      height: window.innerHeight 
    });
  };

  window.addEventListener('resize', handleResize);
}

// Initialize chart when DOM is loaded
document.addEventListener('DOMContentLoaded', initChart);
