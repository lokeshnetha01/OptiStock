import { SaleTransaction } from '../types';

export interface CSVRowError {
  rowNumber: number;
  rawRow: string;
  reason: string;
}

export interface CSVParseResult {
  validRecords: Array<{
    date: string;
    productId: string;
    quantitySold: number;
    price: number;
    promotion: boolean;
  }>;
  failedRows: CSVRowError[];
  totalRows: number;
}

/**
 * Helper to prevent CSV Formula Injection (Excel / Sheets macro injection).
 * Strips or escapes leading characters like '=', '+', '-', '@', '\t', '\r' from string inputs.
 */
export function sanitizeCSVCell(val: string): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (/^[=+@\-\t\r]/.test(trimmed)) {
    // Strip leading formula execution character to prevent CSV injection
    return trimmed.replace(/^[=+@\-\t\r]+/, '');
  }
  return trimmed;
}

/**
 * Parses raw CSV string and validates expected columns:
 * date,productId,quantitySold,price,promotion
 */
export function parseSalesCSV(csvText: string): CSVParseResult {
  const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length === 0) {
    return {
      validRecords: [],
      failedRows: [{ rowNumber: 0, rawRow: '', reason: 'CSV file is empty' }],
      totalRows: 0,
    };
  }

  // Parse headers
  const headerLine = lines[0];
  const headers = headerLine.split(',').map(h => h.trim().toLowerCase());

  const requiredColumns = ['date', 'productid', 'quantitysold', 'price', 'promotion'];
  const missingHeaders = requiredColumns.filter(req => !headers.includes(req));

  if (missingHeaders.length > 0) {
    return {
      validRecords: [],
      failedRows: [
        {
          rowNumber: 1,
          rawRow: headerLine,
          reason: `Missing required column headers: ${missingHeaders.join(', ')}. Required headers are: date, productId, quantitySold, price, promotion`,
        },
      ],
      totalRows: lines.length - 1,
    };
  }

  const dateIdx = headers.indexOf('date');
  const productIdx = headers.indexOf('productid');
  const qtyIdx = headers.indexOf('quantitysold');
  const priceIdx = headers.indexOf('price');
  const promoIdx = headers.indexOf('promotion');

  const validRecords: CSVParseResult['validRecords'] = [];
  const failedRows: CSVRowError[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    if (!rawLine) continue;

    // Split CSV handling basic comma values
    const cols = rawLine.split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));

    const rowNum = i + 1; // 1-indexed line number including header

    if (cols.length < requiredColumns.length) {
      failedRows.push({
        rowNumber: rowNum,
        rawRow: rawLine,
        reason: `Insufficient columns (found ${cols.length}, expected at least 5)`,
      });
      continue;
    }

    const rawDate = cols[dateIdx];
    const rawProduct = cols[productIdx];
    const rawQty = cols[qtyIdx];
    const rawPrice = cols[priceIdx];
    const rawPromo = cols[promoIdx];

    const errors: string[] = [];

    // 1. Validate date
    if (!rawDate) {
      errors.push('Date is missing');
    } else {
      const parsedTime = Date.parse(rawDate);
      if (isNaN(parsedTime)) {
        errors.push(`Invalid date format "${rawDate}". Use YYYY-MM-DD or standard date format`);
      }
    }

    // 2. Validate productId
    if (!rawProduct) {
      errors.push('ProductId is missing');
    }

    // 3. Validate quantitySold
    const qtyNum = Number(rawQty);
    if (rawQty === '' || isNaN(qtyNum) || !Number.isInteger(qtyNum) || qtyNum <= 0) {
      errors.push(`Invalid quantitySold "${rawQty}". Must be a positive integer > 0`);
    }

    // 4. Validate price
    const priceNum = Number(rawPrice);
    if (rawPrice === '' || isNaN(priceNum) || priceNum <= 0) {
      errors.push(`Invalid price "${rawPrice}". Must be a positive number > 0`);
    }

    // 5. Validate promotion
    let isPromo = false;
    const lowerPromo = String(rawPromo).toLowerCase();
    if (['1', 'true', 'yes', 'y'].includes(lowerPromo)) {
      isPromo = true;
    } else if (['0', 'false', 'no', 'n', ''].includes(lowerPromo)) {
      isPromo = false;
    } else {
      errors.push(`Invalid promotion value "${rawPromo}". Must be 0, 1, true, or false`);
    }

    if (errors.length > 0) {
      failedRows.push({
        rowNumber: rowNum,
        rawRow: rawLine,
        reason: errors.join('; '),
      });
    } else {
      // Normalize date format to YYYY-MM-DD if possible
      let formattedDate = rawDate;
      try {
        const d = new Date(rawDate);
        formattedDate = d.toISOString().split('T')[0];
      } catch (e) {
        // keep rawDate
      }

      validRecords.push({
        date: formattedDate,
        productId: sanitizeCSVCell(rawProduct),
        quantitySold: qtyNum,
        price: priceNum,
        promotion: isPromo,
      });
    }
  }

  return {
    validRecords,
    failedRows,
    totalRows: lines.length - 1,
  };
}
