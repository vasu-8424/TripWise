import type { Hotel, ItineraryDay, PackingItem, Place, WeatherForecastDay } from '@tripwise/types';

import type { CategoryAllocationData } from '@/components/trips/detail/BudgetDonutChart';

import type { Trip, TripTransitResponse } from './types';

interface PdfExportOptions {
  trip: Trip;
  places: Place[];
  hotels: Hotel[];
  transitData: TripTransitResponse | null;
  allocations: CategoryAllocationData[];
  itineraryDays: ItineraryDay[];
  packingItems: PackingItem[];
  weatherForecast?: WeatherForecastDay[];
}

export function printOrDownloadClientPdf({
  trip,
  hotels,
  transitData,
  allocations,
  itineraryDays,
  packingItems,
}: PdfExportOptions) {
  const selectedHotel = hotels.find((h) => h.isSelected) || hotels[0];
  const selectedTransit = transitData?.travelOptions?.find((t) => t.is_selected) || transitData?.travelOptions?.[0];

  const formattedStartDate = new Date(trip.startDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const formattedEndDate = new Date(trip.endDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    throw new Error('Pop-up blocked. Please allow pop-ups to generate PDF.');
  }

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>TripWise Itinerary - ${trip.destination}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700&display=swap');
    
    @page {
      size: A4;
      margin: 18mm 16mm 18mm 16mm;
    }
    
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1a1a1a;
      background: #ffffff;
      line-height: 1.4;
      font-size: 11px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .header-tag {
      font-size: 8px;
      font-weight: 700;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: #767676;
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid #eaeaea;
      padding-bottom: 6px;
      margin-bottom: 16px;
    }

    .hero-banner {
      background: #0a0a0a;
      color: #ffffff;
      padding: 22px;
      border-radius: 12px;
      margin-bottom: 20px;
    }

    .hero-title {
      font-family: 'Cinzel', serif;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
      text-transform: uppercase;
    }

    .hero-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 9px;
      font-weight: 600;
      color: #d1d5db;
      border-top: 1px solid rgba(255,255,255,0.15);
      padding-top: 10px;
    }

    .section-title {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: #0a0a0a;
      margin: 18px 0 8px 0;
      border-left: 3px solid #0a0a0a;
      padding-left: 8px;
    }

    .card {
      background: #fafafa;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 12px;
    }

    .card-title-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 4px;
    }

    .card-title {
      font-size: 12px;
      font-weight: 700;
      color: #0a0a0a;
    }

    .card-price {
      font-size: 12px;
      font-weight: 700;
      color: #0a0a0a;
    }

    .card-sub {
      font-size: 9px;
      color: #6b7280;
      margin-bottom: 4px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      margin-bottom: 14px;
      font-size: 9.5px;
    }

    th {
      background: #0a0a0a;
      color: #ffffff;
      text-align: left;
      padding: 6px 10px;
      font-size: 8px;
      font-weight: 700;
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }

    td {
      padding: 6px 10px;
      border-bottom: 1px solid #e5e7eb;
    }

    tr:nth-child(even) td {
      background: #fafafa;
    }

    .day-header {
      background: #f3f4f6;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 8px 10px;
      margin-top: 14px;
      margin-bottom: 6px;
      page-break-after: avoid;
    }

    .day-num {
      font-size: 8px;
      font-weight: 700;
      color: #4b5563;
      text-transform: uppercase;
    }

    .day-theme {
      font-size: 11px;
      font-weight: 700;
      color: #0a0a0a;
    }

    .item-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      border-bottom: 1px solid #f3f4f6;
      font-size: 9px;
    }

    .item-time {
      font-weight: 700;
      min-width: 55px;
      color: #1f2937;
    }

    .item-title {
      font-weight: 600;
      flex: 1;
      color: #111827;
    }

    .item-cost {
      font-weight: 700;
      color: #0a0a0a;
      min-width: 60px;
      text-align: right;
    }

    .footer-bar {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #eaeaea;
      display: flex;
      justify-content: space-between;
      font-size: 8px;
      color: #767676;
    }

    @media print {
      body { margin: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header-tag">
    <span>TRIPWISE AI • BESPOKE TRAVEL DOSSIER</span>
    <span>CONFIDENTIAL & PRIVATE CLIENT</span>
  </div>

  <div class="hero-banner">
    <div style="font-size: 8px; font-weight: 700; letter-spacing: 1.5px; opacity: 0.8; margin-bottom: 4px;">EXCLUSIVE ITINERARY DOSSIER</div>
    <div class="hero-title">${trip.destination}</div>
    <div class="hero-meta">
      <span>🗓️ ${formattedStartDate} – ${formattedEndDate}</span>
      <span>🏷️ ${trip.travelStyle.toUpperCase()} STYLE</span>
      <span>💰 BUDGET: ${trip.currency} ${trip.totalBudget.toLocaleString()}</span>
      <span>📍 DEPARTURE: ${trip.sourceLocation || 'ORIGIN'}</span>
    </div>
  </div>

  ${
    selectedHotel
      ? `
  <div class="section-title">01. Verified Accommodation & Stay</div>
  <div class="card">
    <div class="card-title-row">
      <div class="card-title">${selectedHotel.name}</div>
      <div class="card-price">${trip.currency} ${selectedHotel.pricePerNight.toLocaleString()} / night</div>
    </div>
    <div class="card-sub">★ Rating: ${selectedHotel.rating ? selectedHotel.rating.toFixed(1) : '4.8'} • ${selectedHotel.distanceKm ? `${selectedHotel.distanceKm} km from center` : 'Prime location'}</div>
    ${selectedHotel.whyRecommended ? `<div style="font-size: 9px; font-style: italic; color: #374151; margin-top: 4px;">"${selectedHotel.whyRecommended}"</div>` : ''}
    ${selectedHotel.amenities?.length ? `<div style="margin-top: 6px; font-size: 8.5px; color: #6b7280;">Amenities: ${selectedHotel.amenities.join(' • ')}</div>` : ''}
  </div>`
      : ''
  }

  ${
    selectedTransit
      ? `
  <div class="section-title">02. Intercity Transit & Route Plan</div>
  <div class="card">
    <div class="card-title-row">
      <div class="card-title">★ ${selectedTransit.title} (${selectedTransit.tag || 'Primary'})</div>
      <div class="card-price">${trip.currency} ${selectedTransit.estimated_cost_per_person.toLocaleString()} / person</div>
    </div>
    <div class="card-sub">Carrier: ${selectedTransit.provider_or_line || 'Verified Transit'} • Duration: ${selectedTransit.duration_formatted}</div>
    <div style="font-size: 9px; color: #4b5563; margin-top: 2px;">Route: ${selectedTransit.departure_hub} ➔ ${selectedTransit.arrival_hub}</div>
    ${selectedTransit.booking_tip ? `<div style="font-size: 8.5px; font-style: italic; color: #1f2937; margin-top: 4px;">💡 Concierge Tip: ${selectedTransit.booking_tip}</div>` : ''}
  </div>`
      : ''
  }

  ${
    allocations.length > 0
      ? `
  <div class="section-title">03. Financial Budget Architecture</div>
  <table>
    <thead>
      <tr>
        <th>Category</th>
        <th style="text-align: center;">Allocation</th>
        <th style="text-align: right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${allocations
        .map(
          (a) => `
      <tr>
        <td><strong>${a.name || a.category.toUpperCase()}</strong></td>
        <td style="text-align: center;">${a.percentage.toFixed(1)}%</td>
        <td style="text-align: right; font-weight: 700;">${trip.currency} ${a.amount.toLocaleString()}</td>
      </tr>`,
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }

  ${
    itineraryDays.length > 0
      ? `
  <div class="section-title">04. Day-by-Day Curated Itinerary</div>
  ${itineraryDays
    .map(
      (day) => `
    <div class="day-header">
      <div class="day-num">DAY ${day.dayNumber} • ${new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
      <div class="day-theme">${day.theme || 'Curated Exploration & Regional Highlights'}</div>
    </div>
    ${
      day.items?.length
        ? day.items
            .map(
              (item, idx) => `
      <div class="item-row">
        <div class="item-time">${item.startTime || '09:30'}</div>
        <div class="item-title">${idx + 1}. ${item.title}${item.durationMinutes ? ` <span style="color: #9ca3af; font-weight: 400;">(~${item.durationMinutes}m)</span>` : ''}</div>
        <div class="item-cost">${item.cost && Number(item.cost) > 0 ? `${trip.currency} ${Number(item.cost).toLocaleString()}` : 'Included'}</div>
      </div>`,
            )
            .join('')
        : '<div style="font-size: 8.5px; color: #9ca3af; padding: 4px 0;">No activities scheduled</div>'
    }
  `,
    )
    .join('')}`
      : ''
  }

  ${
    packingItems.length > 0
      ? `
  <div class="section-title">05. Essential Packing Checklist</div>
  <div class="card" style="font-size: 8.5px; line-height: 1.6; color: #374151;">
    ${packingItems.map((p) => `[  ] ${p.itemName} (${p.category})`).join(' &nbsp; • &nbsp; ')}
  </div>`
      : ''
  }

  <div class="footer-bar">
    <span>Curated by TripWise AI Intelligent Travel Architecture</span>
    <span>Generated on ${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}</span>
  </div>

  <script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
      }, 400);
    };
  </script>
</body>
</html>
  `;

  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}
