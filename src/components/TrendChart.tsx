import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface TrendChartProps {
  id: string;
  data: number[];
  labels: string[];
  strokeColor: string;
  fillColor: string;
  isCurrency?: boolean;
  formatValue?: (val: number) => string;
}

export default function TrendChart({
  id,
  data,
  labels,
  strokeColor,
  fillColor,
  isCurrency = false,
  formatValue
}: TrendChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0
    }).format(val);
  };

  const formatAxis = (val: number) => {
    if (formatValue) return formatValue(val);
    return isCurrency ? formatCurrency(val).replace('NGN', '₦') : Math.round(val).toLocaleString();
  };

  const width = 500;
  const height = 180;
  const paddingLeft = 60;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxVal = Math.max(...data) * 1.1 || 100;
  const minVal = Math.min(...data) * 0.9 >= 0 ? Math.min(...data) * 0.9 : 0;
  const valRange = maxVal - minVal || 1;

  const points = data.map((val, idx) => {
    const x = paddingLeft + (idx / (data.length - 1 || 1)) * chartWidth;
    const y = paddingTop + chartHeight - ((val - minVal) / valRange) * chartHeight;
    return { x, y, value: val };
  });

  let pathD = '';
  if (points.length > 0) {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const cpX1 = points[i - 1].x + (points[i].x - points[i - 1].x) / 2;
      const cpY1 = points[i - 1].y;
      const cpX2 = points[i - 1].x + (points[i].x - points[i - 1].x) / 2;
      const cpY2 = points[i].y;
      pathD += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${points[i].x} ${points[i].y}`;
    }
  }

  const fillD = pathD ? `${pathD} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z` : '';

  const hoveredPoint = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div className="relative w-full h-[180px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full select-none overflow-visible">
        {/* Y Axis Grid Lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = paddingTop + chartHeight * ratio;
          const gridVal = maxVal - ratio * valRange;
          return (
            <g key={idx} className="opacity-40">
              <line
                x1={paddingLeft}
                y1={y}
                x2={width - paddingRight}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={paddingLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="text-[9px] font-mono fill-muted-foreground"
              >
                {formatAxis(gridVal)}
              </text>
            </g>
          );
        })}

        {/* X Axis Labels */}
        {labels.map((label, idx) => {
          const x = paddingLeft + (idx / (labels.length - 1 || 1)) * chartWidth;
          return (
            <text
              key={idx}
              x={x}
              y={height - 8}
              textAnchor="middle"
              className="text-[9px] font-sans fill-muted-foreground"
            >
              {label}
            </text>
          );
        })}

        {/* Area Fill */}
        <AnimatePresence>
          {fillD && (
            <motion.path
              key={`${id}-fill`}
              d={fillD}
              fill={fillColor}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
            />
          )}
        </AnimatePresence>

        {/* Line Path */}
        <AnimatePresence>
          {pathD && (
            <motion.path
              key={`${id}-line`}
              d={pathD}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: "easeInOut" }}
            />
          )}
        </AnimatePresence>

        {/* Hover Interactive Points */}
        {points.map((pt, idx) => (
          <g key={idx}>
            <motion.circle
              cx={pt.x}
              cy={pt.y}
              r="4"
              className="fill-card stroke-[2px] transition-colors"
              stroke={strokeColor}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3 + idx * 0.05, type: "spring", stiffness: 300 }}
              whileHover={{ scale: 1.5 }}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
            {/* Invisible larger hover zone */}
            <circle
              cx={pt.x}
              cy={pt.y}
              r="16"
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          </g>
        ))}
      </svg>

      {/* Floating Tooltip */}
      <AnimatePresence>
        {hoveredPoint && hoveredIndex !== null && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute z-20 bg-slate-950/95 dark:bg-slate-900/95 backdrop-blur-xs text-white rounded-lg px-2.5 py-1.5 text-xs shadow-xl border border-slate-800 pointer-events-none transform -translate-x-1/2 -translate-y-full"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100 - 8}%`
            }}
          >
            <div className="font-semibold">{isCurrency ? formatCurrency(hoveredPoint.value) : hoveredPoint.value.toLocaleString()}</div>
            <div className="text-[9px] text-slate-400">{labels[hoveredIndex]}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
