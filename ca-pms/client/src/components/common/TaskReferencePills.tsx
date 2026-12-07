import { ExternalLink, FileCheck2, FolderOpen } from 'lucide-react';
import { isExternalHttpUrl } from '../../utils/taskHelpers';

interface TaskReferencePillsProps {
  filingReference?: string | null;
  workingPaperUrl?: string | null;
  compact?: boolean;
}

export function TaskReferencePills({
  filingReference,
  workingPaperUrl,
  compact = false,
}: TaskReferencePillsProps) {
  const ref = filingReference?.trim();
  const wp = workingPaperUrl?.trim();

  if (!ref && !wp) {
    return null;
  }

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? 'text-[11px]' : 'text-xs'}`}>
      {ref && (
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
          title="Statutory Filing Reference (ARN / SRN / UDIN)"
        >
          <FileCheck2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">Filing Ref:</span>
          <span className="font-mono">{ref}</span>
        </span>
      )}

      {wp &&
        (isExternalHttpUrl(wp) ? (
          <a
            href={wp}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#eef4fa] border border-[#c9d9eb] text-[#1e3a5f] hover:bg-[#dce8f5] font-medium transition-colors max-w-xs truncate"
            title={wp}
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Working Paper Link</span>
          </a>
        ) : (
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 font-medium max-w-xs truncate"
            title={wp}
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate font-mono">{wp}</span>
          </span>
        ))}
    </div>
  );
}
