import React, { useEffect, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import type { AttachmentMeta } from '../types/study';
import { formatFileSize } from '../utils/dateUtils';
import {
  getAttachmentBlob,
  isPreviewableImage,
  isPreviewablePdf,
  isPreviewableText,
} from '../utils/fileStorage';

interface AttachmentPreviewModalProps {
  attachment: AttachmentMeta | null;
  onClose: () => void;
  onDownload: (att: AttachmentMeta) => void;
  loadAttachmentBlob?: (att: AttachmentMeta) => Promise<Blob | null>;
}

export function AttachmentPreviewModal({
  attachment,
  onClose,
  onDownload,
  loadAttachmentBlob,
}: AttachmentPreviewModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!attachment) {
      setObjectUrl(null);
      setTextContent(null);
      setError(null);
      return;
    }

    let revoked = false;
    let currentUrl: string | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      setTextContent(null);
      setObjectUrl(null);

      const blob = loadAttachmentBlob
        ? await loadAttachmentBlob(attachment!)
        : await getAttachmentBlob(attachment!.id);
      if (revoked) return;

      if (!blob) {
        setError('Arquivo não encontrado localmente nem na nuvem.');
        setLoading(false);
        return;
      }

      if (isPreviewableText(attachment!.type, attachment!.name)) {
        try {
          const text = await blob.text();
          if (!revoked) setTextContent(text);
        } catch {
          if (!revoked) setError('Não foi possível ler o conteúdo deste arquivo.');
        }
      } else {
        currentUrl = URL.createObjectURL(blob);
        if (!revoked) setObjectUrl(currentUrl);
      }

      setLoading(false);
    }

    load();

    return () => {
      revoked = true;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [attachment, loadAttachmentBlob]);

  if (!attachment) return null;

  const isImg = isPreviewableImage(attachment.type, attachment.name);
  const isPdf = isPreviewablePdf(attachment.type, attachment.name);
  const isTxt = isPreviewableText(attachment.type, attachment.name);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-panel-in"
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {attachment.name}
            </h3>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {formatFileSize(attachment.size)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(attachment)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar visualização"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-50 dark:bg-[#0B0F17] p-4 sm:p-6 flex items-center justify-center min-h-[320px]">
          {loading ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Carregando arquivo...
            </p>
          ) : error ? (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          ) : isImg && objectUrl ? (
            <img
              src={objectUrl}
              alt={attachment.name}
              className="max-w-full max-h-[70vh] object-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
            />
          ) : isPdf && objectUrl ? (
            <iframe
              src={objectUrl}
              title={attachment.name}
              className="w-full h-[70vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
            />
          ) : isTxt && textContent !== null ? (
            <pre className="w-full h-full max-h-[70vh] overflow-auto p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words self-start">
              {textContent}
            </pre>
          ) : (
            <div className="text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-700 dark:text-slate-300">
                Pré-visualização não disponível para este formato.
              </p>
              <button
                type="button"
                onClick={() => onDownload(attachment)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar arquivo</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
