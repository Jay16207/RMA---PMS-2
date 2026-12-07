import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Search,
} from 'lucide-react';
import { http } from '../api/http';
import { useNewTaskDraft } from '../context/NewTaskDraftContext';
import { ClientItem } from '../types/api';

const ENTITY_TYPES = ['All', 'Pvt. Ltd.', 'LLP', 'Partnership', 'Proprietorship'];

export function NewTaskStep1ClientsPage() {
  const navigate = useNavigate();
  const { selectedClients, setSelectedClients } = useNewTaskDraft();

  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('All');

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (entityType !== 'All') queryParams.set('entityType', entityType);

  const { data, isLoading } = useQuery<{ clients: ClientItem[] }>({
    queryKey: ['clients', search.trim(), entityType],
    queryFn: () =>
      http.get<{ clients: ClientItem[] }>(
        `/api/v1/clients${queryParams.toString() ? `?${queryParams.toString()}` : ''}`,
      ),
  });

  const visibleClients = data?.clients ?? [];
  const selectedIds = useMemo(
    () => new Set(selectedClients.map((c) => c.id)),
    [selectedClients],
  );

  const toggleClient = (client: ClientItem) => {
    setSelectedClients((prev) =>
      prev.some((c) => c.id === client.id)
        ? prev.filter((c) => c.id !== client.id)
        : [...prev, client],
    );
  };

  const selectAllVisible = () => {
    setSelectedClients((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      for (const c of visibleClients) {
        map.set(c.id, c);
      }
      return Array.from(map.values());
    });
  };

  const clearSelection = () => {
    setSelectedClients([]);
  };

  return (
    <div className="max-w-[1150px] mx-auto space-y-6 pb-20">
      {/* Header + 2-Step Indicator */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/my-work')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            My Work
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Create New Task</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Select one or multiple clients to create tasks in a single batch
            </p>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1e3a5f] text-white font-semibold">
            <span className="w-4 h-4 rounded-full bg-white text-[#1e3a5f] text-[10px] font-bold flex items-center justify-center">
              1
            </span>
            Select Client(s)
          </span>
          <span className="w-6 h-0.5 bg-slate-300" />
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-200 text-slate-600 font-semibold">
            <span className="w-4 h-4 rounded-full bg-white text-slate-600 text-[10px] font-bold flex items-center justify-center">
              2
            </span>
            Choose Work
          </span>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client name, code, GSTIN or PAN..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            aria-label="Filter by Entity Type"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
          >
            {ENTITY_TYPES.map((et) => (
              <option key={et} value={et}>
                {et === 'All' ? 'All Entity Types' : et}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={selectAllVisible}
            disabled={visibleClients.length === 0}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-xs font-semibold text-slate-700"
          >
            Select All Visible
          </button>
          <button
            type="button"
            onClick={clearSelection}
            disabled={selectedClients.length === 0}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-600"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Multi-select Clients Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-5 w-12">Select</th>
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-5">Client Name</th>
                <th className="py-3.5 px-5">Entity Type</th>
                <th className="py-3.5 px-5">GSTIN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {isLoading && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-xs text-slate-400">
                    Loading firm client directory...
                  </td>
                </tr>
              )}

              {!isLoading && visibleClients.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-xs text-slate-400">
                    No clients match your search filter.
                  </td>
                </tr>
              )}

              {visibleClients.map((client) => {
                const isSelected = selectedIds.has(client.id);
                return (
                  <tr
                    key={client.id}
                    onClick={() => toggleClient(client)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#eef4fa]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3.5 px-5">
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-[#1e3a5f] border-[#1e3a5f] text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-[#1e3a5f] whitespace-nowrap">
                      {client.clientCode}
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>{client.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-slate-600">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 font-medium">
                        {client.entityType}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-xs font-mono text-slate-600">
                      {client.gstin ?? '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 shadow-lg">
        <div className="max-w-[1150px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="text-sm font-medium text-slate-700">
            <span className="font-bold text-[#1e3a5f]">{selectedClients.length}</span>{' '}
            client{selectedClients.length === 1 ? '' : 's'} selected
          </div>

          <button
            type="button"
            disabled={selectedClients.length === 0}
            onClick={() => navigate('/my-work/new/work')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-[#152b47] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            Next: Choose Work
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
