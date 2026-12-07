import React, { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { ApiRequestError, http } from '../../api/http';
import { useToast } from '../../context/ToastContext';
import { BulkClientImportRow, BulkClientsResponse } from '../../types/api';
import { Modal } from '../common/Modal';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ParsedCsvResult {
  rows: BulkClientImportRow[];
  parseErrors: Array<{ line: number; message: string }>;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseClientsCsv(rawText: string): ParsedCsvResult {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], parseErrors: [] };
  }

  const firstRow = parseCsvLine(lines[0]!).map((h) =>
    h.toLowerCase().replace(/[^a-z]/g, ''),
  );

  const hasHeader =
    firstRow.includes('clientcode') ||
    firstRow.includes('name') ||
    firstRow.includes('entitytype');

  const colIndex = {
    clientCode: hasHeader ? firstRow.indexOf('clientcode') : 0,
    name: hasHeader ? firstRow.indexOf('name') : 1,
    entityType: hasHeader ? firstRow.indexOf('entitytype') : 2,
    gstin: hasHeader ? firstRow.indexOf('gstin') : 3,
    pan: hasHeader ? firstRow.indexOf('pan') : 4,
  };

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const rows: BulkClientImportRow[] = [];
  const parseErrors: Array<{ line: number; message: string }> = [];

  if (hasHeader && (colIndex.clientCode < 0 || colIndex.name < 0 || colIndex.entityType < 0)) {
    return {
      rows: [],
      parseErrors: [
        {
          line: 1,
          message: 'CSV header must include clientCode, name, and entityType columns',
        },
      ],
    };
  }

  dataLines.forEach((rawLine, idx) => {
    const lineNum = hasHeader ? idx + 2 : idx + 1;
    const cols = parseCsvLine(rawLine);
    const clientCode = (cols[colIndex.clientCode] ?? '').trim().toUpperCase();
    const name = (cols[colIndex.name] ?? '').trim();
    const entityType = (cols[colIndex.entityType] ?? '').trim();
    const gstin = colIndex.gstin >= 0 ? (cols[colIndex.gstin] ?? '').trim().toUpperCase() : '';
    const pan = colIndex.pan >= 0 ? (cols[colIndex.pan] ?? '').trim().toUpperCase() : '';

    if (clientCode.length < 2 || name.length < 2 || entityType.length < 2) {
      parseErrors.push({
        line: lineNum,
        message: 'Row requires valid clientCode, name, and entityType (min 2 chars)',
      });
      return;
    }

    rows.push({
      clientCode,
      name,
      entityType,
      ...(gstin ? { gstin } : {}),
      ...(pan ? { pan } : {}),
    });
  });

  return { rows, parseErrors };
}

export function CsvImportModal({ isOpen, onClose }: CsvImportModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [csvText, setCsvText] = useState('');
  const [result, setResult] = useState<BulkClientsResponse | null>(null);

  const parsed = useMemo(() => parseClientsCsv(csvText), [csvText]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
        setResult(null);
      }
    };
    reader.readAsText(file);
  };

  const importMutation = useMutation({
    mutationFn: () =>
      http.post<BulkClientsResponse>('/api/v1/admin/clients/bulk', {
        rows: parsed.rows.slice(0, 300),
      }),
    onSuccess: (res) => {
      setResult(res);
      void queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      void queryClient.invalidateQueries({ queryKey: ['clients'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      showToast(`Imported ${res.createdCount} client(s)`);
    },
    onError: (err) => {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to import clients';
      showToast(msg, 'error');
    },
  });

  const handleClose = () => {
    setCsvText('');
    setResult(null);
    onClose();
  };

  const tooManyRows = parsed.rows.length > 300;
  const canImport =
    parsed.rows.length > 0 && !tooManyRows && !importMutation.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="3xl"
      title="Bulk Import Clients (CSV)"
      subtitle="Upload or paste client rows using columns: clientCode,name,entityType,gstin,pan"
      footer={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium"
          >
            {result ? 'Done' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={!canImport}
            onClick={() => importMutation.mutate()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            <Upload className="w-4 h-4" />
            {importMutation.isPending
              ? 'Importing...'
              : `Import ${parsed.rows.length} Client${parsed.rows.length === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 space-y-0.5">
            <div className="font-semibold text-slate-800 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-[#1e3a5f]" />
              Expected CSV Headers
            </div>
            <p className="font-mono text-[11px] text-slate-500">
              clientCode,name,entityType,gstin,pan
            </p>
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#c9d9eb] bg-white hover:bg-[#eef4fa] text-[#1e3a5f] text-xs font-semibold cursor-pointer transition-colors shrink-0">
            <Upload className="w-3.5 h-3.5" />
            Choose .csv File
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label
            htmlFor="csv-paste-input"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Paste CSV Data (Max 300 rows per batch)
          </label>
          <textarea
            id="csv-paste-input"
            rows={5}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setResult(null);
            }}
            placeholder={
              'clientCode,name,entityType,gstin,pan\nCLI-101,Mehta Textiles Pvt Ltd,Private Limited,27AAACM1234F1Z2,AAACM1234F'
            }
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-mono text-slate-800 placeholder:text-slate-400"
          />
        </div>

        {tooManyRows && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Parsed {parsed.rows.length} rows. Please split into batches of up to 300 rows.
          </div>
        )}

        {parsed.parseErrors.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 space-y-1">
            <div className="font-semibold">
              Skipped {parsed.parseErrors.length} malformed line(s) during preview:
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {parsed.parseErrors.slice(0, 5).map((err) => (
                <li key={err.line}>
                  Line {err.line}: {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {parsed.rows.length > 0 && !result && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              Preview ({parsed.rows.length} valid row{parsed.rows.length === 1 ? '' : 's'})
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-52 overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Client Name</th>
                    <th className="py-2 px-3">Entity</th>
                    <th className="py-2 px-3">GSTIN</th>
                    <th className="py-2 px-3">PAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.rows.slice(0, 20).map((r, i) => (
                    <tr key={`${r.clientCode}-${i}`}>
                      <td className="py-2 px-3 font-mono font-semibold text-[#1e3a5f]">
                        {r.clientCode}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-800">{r.name}</td>
                      <td className="py-2 px-3 text-slate-600">{r.entityType}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">{r.gstin || '—'}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">{r.pan || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsed.rows.length > 20 && (
              <div className="text-[11px] text-slate-500">
                Showing first 20 of {parsed.rows.length} parsed rows.
              </div>
            )}
          </div>
        )}

        {result && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Import Complete: {result.createdCount} created, {result.skippedCount} skipped
            </div>
            {result.errors.length > 0 && (
              <div className="text-amber-800 bg-white/80 rounded-lg p-2.5 border border-amber-200 max-h-32 overflow-y-auto">
                <div className="font-semibold mb-1">Skipped Rows:</div>
                <ul className="space-y-0.5 text-[11px]">
                  {result.errors.map((e, idx) => (
                    <li key={`${e.row}-${idx}`}>
                      Row {e.row} ({e.clientCode}): {e.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
