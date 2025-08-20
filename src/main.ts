import { createChart, ColorType, CandlestickData } from 'lightweight-charts';

interface OHLCData {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

async function loadData(): Promise<CandlestickData[]> {
  try {
    const response = await fetch('/usdtrub-data.json');
    const data: OHLCData[] = await response.json();
    
    return data.map(item => ({
      time: item.time,
      open: item.open,
      high: item.high,
      low: item.low,
      close: item.close
    }));
  } catch (error) {
    console.error('Error loading data:', error);
    return [];
  }
}

async function initChart() {
  const chartContainer = document.getElementById('chart');
  if (!chartContainer) {
    console.error('Chart container not found');
    return;
  }

  const chart = createChart(chartContainer, {
    layout: {
      background: { type: ColorType.VerticalGradient, topColor: '#181C27', bottomColor: '#131722' },
      textColor: '#B2B5BE',
    },
    width: chartContainer.clientWidth,
    height: 500,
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

  // Load and set data
  const data = await loadData();
  if (data.length > 0) {
    candlestickSeries.setData(data);
    chart.timeScale().fitContent();
  }

  // Handle resize
  const resizeObserver = new ResizeObserver(entries => {
    if (entries.length === 0 || entries[0].target !== chartContainer) {
      return;
    }
    const newRect = entries[0].contentRect;
    chart.applyOptions({ width: newRect.width, height: newRect.height });
  });

  resizeObserver.observe(chartContainer);
}

// Initialize chart when DOM is loaded
document.addEventListener('DOMContentLoaded', initChart);
